import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { MemorySecureStoreAdapter } from '../../../client-sdk/src/secureStore';
import {
  base64ToBytes,
  buildRecordAad,
  bytesToUtf8,
  decryptRecord,
  getActiveRandomSource,
} from '../../../client-crypto/src';
import {
  clearPersistedData,
  CURRENT_POLICY_VERSION,
  DEFAULT_REMINDER_SETTINGS,
  INITIAL_PERSISTED_DATA,
  loadPersistedData,
  LOCAL_KEY_ALIAS,
  PersistedFlowlyData,
  savePersistedData,
  STORAGE_KEY_V1,
  STORAGE_KEY_V2,
  StorageDecryptionError,
  StorageDeps,
} from '../storage';
import { useFlowlyStore } from '../store';
import { syncClient } from '../syncBridge';

// Non-crypto native RN/Expo module shims required because storage.ts/store.ts/syncBridge.ts
// reference them at module top-level under Jest's Node testEnvironment.
jest.mock('expo/virtual/env', () => ({
  env: process.env,
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

jest.mock('expo-file-system', () => ({
  File: jest.fn(),
  Paths: { cache: '/tmp' },
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => false),
  shareAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'undetermined' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'denied' })),
  setNotificationChannelAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
}));

function createMemoryKvStore(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    map,
    getItem: async (key: string) => map.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: async (key: string) => {
      map.delete(key);
    },
  };
}

describe('Encrypted local storage, recovery & consent enforcement', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('defaults all reminder settings to false', () => {
    expect(DEFAULT_REMINDER_SETTINGS.periodAlertEnabled).toBe(false);
    expect(DEFAULT_REMINDER_SETTINGS.dailyLogEnabled).toBe(false);
    expect(DEFAULT_REMINDER_SETTINGS.reliefReminderEnabled).toBe(false);
    expect(INITIAL_PERSISTED_DATA.consent).toBeNull();
    expect(INITIAL_PERSISTED_DATA.showFertileWindow).toBe(false);
    expect('ageGate' in INITIAL_PERSISTED_DATA).toBe(false);
  });

  it('encrypts persisted state with real XChaCha20-Poly1305 (no mocked crypto)', async () => {
    // In Node/Jest without native expo-crypto, randomBytes uses WebCrypto CSPRNG
    expect(getActiveRandomSource()).toBe('globalThis.crypto.getRandomValues');

    const kv = createMemoryKvStore();
    const secure = new MemorySecureStoreAdapter();
    const deps: StorageDeps = { kvStore: kv, secureStore: secure };

    const sample: PersistedFlowlyData = {
      version: 2,
      consent: {
        policyVersion: CURRENT_POLICY_VERSION,
        coreProcessingAccepted: true,
        remindersAccepted: false,
        syncAccepted: false,
        updatedAt: '2026-12-14T10:00:00.000Z',
      },
      hasCompletedOnboarding: true,
      defaultCycleLength: 29,
      defaultPeriodLength: 5,
      periods: [{ id: 'p1', startDate: '2026-12-01', endDate: '2026-12-05' }],
      dailyLogs: {
        '2026-12-01': {
          date: '2026-12-01',
          flow: 'Heavy',
          symptoms: ['Cramps'],
          mood: 'Sensitive',
          painLevel: 7,
          notes: 'Real-Cipher-Secret-Note',
        },
      },
      reminderSettings: { ...DEFAULT_REMINDER_SETTINGS },
      showFertileWindow: false,
      completedSwaps: ['swap-1'],
    };

    await savePersistedData(sample, deps);

    const rawV2 = kv.map.get(STORAGE_KEY_V2);
    expect(rawV2).toBeDefined();
    expect(kv.map.get(STORAGE_KEY_V1)).toBeUndefined();
    expect(rawV2).not.toContain('Real-Cipher-Secret-Note');
    expect(rawV2).not.toContain('Cramps');

    const storedKeyB64 = await secure.getItem(LOCAL_KEY_ALIAS);
    expect(storedKeyB64).toBeTruthy();

    // Independently verify wire envelope decrypts directly with @noble/ciphers xchacha20poly1305
    const envelope = JSON.parse(rawV2!);
    const keyBytes = base64ToBytes(storedKeyB64!);
    const nonceBytes = base64ToBytes(envelope.nonceB64);
    const cipherBytes = base64ToBytes(envelope.ciphertextB64);
    const aad = buildRecordAad('local-device', 'flowly-state', 2);
    const rawPlainBytes = xchacha20poly1305(keyBytes, nonceBytes, aad).decrypt(
      cipherBytes
    );
    expect(JSON.parse(bytesToUtf8(rawPlainBytes))).toEqual(sample);

    const loaded = await loadPersistedData(deps);
    expect(loaded).toEqual(sample);
  });

  it('migrates legacy plaintext v1 to encrypted v2, verifies, and deletes v1', async () => {
    const legacyV1 = {
      version: 1,
      hasCompletedOnboarding: true,
      defaultCycleLength: 30,
      defaultPeriodLength: 6,
      periods: [{ id: 'legacy-1', startDate: '2026-11-10', endDate: '2026-11-15' }],
      dailyLogs: {
        '2026-11-10': {
          date: '2026-11-10',
          flow: 'Medium',
          symptoms: ['Fatigue'],
          notes: 'Legacy-Migrated-Note',
        },
      },
      reminderSettings: {
        periodAlertEnabled: true,
        periodDaysBefore: 3,
        dailyLogEnabled: false,
        dailyLogHour: 20,
        dailyLogMinute: 0,
        reliefReminderEnabled: false,
      },
      completedSwaps: ['warm-tea'],
    };

    const kv = createMemoryKvStore({
      [STORAGE_KEY_V1]: JSON.stringify(legacyV1),
    });
    const secure = new MemorySecureStoreAdapter();
    const deps: StorageDeps = { kvStore: kv, secureStore: secure };

    const migrated = await loadPersistedData(deps);

    expect(migrated.version).toBe(2);
    expect(migrated.periods).toEqual(legacyV1.periods);
    expect(migrated.dailyLogs['2026-11-10']?.notes).toBe('Legacy-Migrated-Note');
    expect(kv.map.get(STORAGE_KEY_V1)).toBeUndefined();
    expect(kv.map.get(STORAGE_KEY_V2)).toBeDefined();
    expect(kv.map.get(STORAGE_KEY_V2)).not.toContain('Legacy-Migrated-Note');
    expect(migrated.consent).toBeNull();
    expect('ageGate' in migrated).toBe(false);
  });

  it('migrates old v2 blobs containing obsolete ageGate cleanly without forcing re-consent when policyVersion matches', async () => {
    const kv = createMemoryKvStore();
    const secure = new MemorySecureStoreAdapter();
    const deps: StorageDeps = { kvStore: kv, secureStore: secure };

    // Simulate legacy install containing old ageGate field alongside matching consent policyVersion
    const oldShapeWithAge = {
      version: 2,
      ageGate: { isAdultDeclared: true, declaredAt: '2026-12-14T10:00:00.000Z' },
      consent: {
        policyVersion: CURRENT_POLICY_VERSION,
        coreProcessingAccepted: true,
        remindersAccepted: false,
        syncAccepted: false,
        updatedAt: '2026-12-14T10:00:00.000Z',
      },
      hasCompletedOnboarding: true,
      defaultCycleLength: 28,
      defaultPeriodLength: 5,
      periods: [{ id: 'old-1', startDate: '2026-12-01' }],
      dailyLogs: {},
      reminderSettings: { ...DEFAULT_REMINDER_SETTINGS },
      showFertileWindow: false,
      completedSwaps: [],
    };
    // Cast to satisfy TS so we test reading legacy shape persisted on disk
    await savePersistedData(
      oldShapeWithAge as unknown as PersistedFlowlyData,
      deps
    );

    const loaded = await loadPersistedData(deps);
    expect('ageGate' in loaded).toBe(false);
    expect(loaded.consent?.coreProcessingAccepted).toBe(true);
    expect(loaded.consent?.policyVersion).toBe(CURRENT_POLICY_VERSION);
    expect(loaded.periods).toEqual([{ id: 'old-1', startDate: '2026-12-01' }]);

    await useFlowlyStore.getState().hydrate(deps);
    const hydratedConsent = useFlowlyStore.getState().consent;
    expect(hydratedConsent?.coreProcessingAccepted).toBe(true);
    expect(hydratedConsent?.policyVersion).toBe(CURRENT_POLICY_VERSION);
    expect(useFlowlyStore.getState().prediction.expectedStartDate).toBeTruthy();

    await savePersistedData(loaded, deps);
    const reloadedAfterSave = await loadPersistedData(deps);
    expect('ageGate' in reloadedAfterSave).toBe(false);
  });

  it('completes consent flow without requiring or storing any age field', async () => {
    useFlowlyStore.setState({
      ...INITIAL_PERSISTED_DATA,
      hydrated: true,
      recoveryError: null,
    });
    const kv = createMemoryKvStore();
    const secure = new MemorySecureStoreAdapter();
    // Save state cleanly via store action & verify consent shape omits age
    await useFlowlyStore.getState().saveFirstLaunchConsent({
      coreProcessingAccepted: true,
      remindersAccepted: false,
      syncAccepted: false,
    });

    const st = useFlowlyStore.getState();
    expect(st.consent?.coreProcessingAccepted).toBe(true);
    expect(st.consent?.policyVersion).toBe(CURRENT_POLICY_VERSION);
    expect(Object.keys(st.consent ?? {}).sort()).toEqual([
      'coreProcessingAccepted',
      'policyVersion',
      'remindersAccepted',
      'syncAccepted',
      'updatedAt',
    ]);
    await clearPersistedData({ kvStore: kv, secureStore: secure });
  });

  it('preserves v1 intact if encrypted v2 verification or key storage fails', async () => {
    const legacyPayload = JSON.stringify({
      version: 1,
      hasCompletedOnboarding: true,
      periods: [{ id: 'keep-me', startDate: '2026-11-15' }],
      dailyLogs: {},
    });
    const kv = createMemoryKvStore({ [STORAGE_KEY_V1]: legacyPayload });
    const failingSecure = new MemorySecureStoreAdapter();
    jest.spyOn(failingSecure, 'setItem').mockRejectedValue(new Error('Keystore locked'));

    const recovered = await loadPersistedData({
      kvStore: kv,
      secureStore: failingSecure,
    });

    expect(recovered.periods[0]?.id).toBe('keep-me');
    expect(kv.map.get(STORAGE_KEY_V1)).toBe(legacyPayload);
    expect(kv.map.get(STORAGE_KEY_V2)).toBeUndefined();
  });

  it('throws StorageDecryptionError and preserves v2 on missing key or corrupt blob (no empty fallback)', async () => {
    const kv = createMemoryKvStore();
    const secure = new MemorySecureStoreAdapter();
    const deps: StorageDeps = { kvStore: kv, secureStore: secure };

    await savePersistedData(
      {
        ...INITIAL_PERSISTED_DATA,
        hasCompletedOnboarding: true,
        periods: [{ id: 'p2', startDate: '2026-12-02' }],
      },
      deps
    );
    const originalV2 = kv.map.get(STORAGE_KEY_V2)!;

    // 1. Tampered ciphertext must throw StorageDecryptionError('corrupt_blob') and keep v2 untouched
    const parsed = JSON.parse(originalV2);
    const ct: string = parsed.ciphertextB64;
    parsed.ciphertextB64 = (ct[0] === 'A' ? 'B' : 'A') + ct.slice(1);
    const tamperedV2 = JSON.stringify(parsed);
    kv.map.set(STORAGE_KEY_V2, tamperedV2);

    const keyB64 = await secure.getItem(LOCAL_KEY_ALIAS);
    expect(() =>
      decryptRecord(base64ToBytes(keyB64!), 'local-device', parsed)
    ).toThrow();

    await expect(loadPersistedData(deps)).rejects.toMatchObject({
      name: 'StorageDecryptionError',
      reason: 'corrupt_blob',
    });
    expect(kv.map.get(STORAGE_KEY_V2)).toBe(tamperedV2);

    // 2. Store hydrate sets recoveryError and does NOT overwrite v2
    await useFlowlyStore.getState().hydrate(deps);
    expect(useFlowlyStore.getState().recoveryError?.reason).toBe('corrupt_blob');
    expect(kv.map.get(STORAGE_KEY_V2)).toBe(tamperedV2);

    // 3. Missing SecureStore key must throw StorageDecryptionError('missing_key')
    kv.map.set(STORAGE_KEY_V2, originalV2);
    await secure.deleteItem(LOCAL_KEY_ALIAS);
    await expect(loadPersistedData(deps)).rejects.toBeInstanceOf(
      StorageDecryptionError
    );
    await useFlowlyStore.getState().hydrate(deps);
    expect(useFlowlyStore.getState().recoveryError?.reason).toBe('missing_key');
    expect(kv.map.get(STORAGE_KEY_V2)).toBe(originalV2);

    // 4. Explicit confirmed erase wipes v2 and key and clears recoveryError
    await useFlowlyStore.getState().eraseCorruptLocalDataAndReset(deps);
    expect(useFlowlyStore.getState().recoveryError).toBeNull();
    expect(kv.map.get(STORAGE_KEY_V2)).toBeUndefined();
    expect(await secure.getItem(LOCAL_KEY_ALIAS)).toBeNull();

    await clearPersistedData(deps);
  });

  it('halts tracking mutations when core local processing consent is withdrawn', async () => {
    useFlowlyStore.setState({
      ...INITIAL_PERSISTED_DATA,
      hydrated: true,
      recoveryError: null,
      consent: {
        policyVersion: CURRENT_POLICY_VERSION,
        coreProcessingAccepted: true,
        remindersAccepted: true,
        syncAccepted: false,
        updatedAt: '2026-12-14T10:00:00.000Z',
      },
      periods: [{ id: 'p1', startDate: '2026-12-01' }],
    });

    await useFlowlyStore
      .getState()
      .updateConsent({ coreProcessingAccepted: false });

    const st = useFlowlyStore.getState();
    expect(st.consent?.coreProcessingAccepted).toBe(false);
    expect(st.reminderSettings.periodAlertEnabled).toBe(false);
    expect(st.reminderSettings.dailyLogEnabled).toBe(false);
    expect(st.prediction.confidence).toBe('Low');

    // Attempted writes while consent withdrawn must be ignored
    const periodsBefore = st.periods.length;
    await st.logPeriodStarted('2026-12-14');
    await st.upsertDailyLog('2026-12-14', { mood: 'Calm' });
    expect(useFlowlyStore.getState().periods).toHaveLength(periodsBefore);
    expect(useFlowlyStore.getState().dailyLogs['2026-12-14']).toBeUndefined();
  });

  it('handles sync consent withdrawal: sign-out retains notice vs hard-delete calls DELETE /v1/account', async () => {
    useFlowlyStore.setState({
      ...INITIAL_PERSISTED_DATA,
      hydrated: true,
      consent: {
        policyVersion: CURRENT_POLICY_VERSION,
        coreProcessingAccepted: true,
        remindersAccepted: false,
        syncAccepted: true,
        updatedAt: '2026-12-14T10:00:00.000Z',
      },
    });

    const logoutSpy = jest.spyOn(syncClient, 'logout').mockResolvedValue();
    await useFlowlyStore.getState().withdrawSyncSignOutOnly(true);
    expect(useFlowlyStore.getState().consent?.syncAccepted).toBe(false);
    expect(useFlowlyStore.getState().cloudDataRetainedNotice).toBe(true);
    logoutSpy.mockRestore();

    // Re-enable sync consent and test delete-cloud-data withdrawal while signed in
    await useFlowlyStore.getState().updateConsent({ syncAccepted: true });
    jest.spyOn(syncClient, 'getStatus').mockReturnValue({
      state: 'synced',
      encryptionActive: true,
      emailVerified: true,
      pendingCount: 0,
      lastSyncedAt: null,
      lastError: null,
      userId: 'u-test-1',
    });
    const delSpy = jest
      .spyOn(syncClient, 'deleteCloudAccount')
      .mockResolvedValue();
    jest.spyOn(syncClient, 'logout').mockResolvedValue();

    await useFlowlyStore
      .getState()
      .withdrawSyncAndDeleteCloud('user@example.com', 'correct-long-password-123');

    expect(delSpy).toHaveBeenCalledWith(
      'user@example.com',
      'correct-long-password-123'
    );
    expect(useFlowlyStore.getState().consent?.syncAccepted).toBe(false);
    expect(useFlowlyStore.getState().cloudDataRetainedNotice).toBe(false);
  });
});
