import { MemorySecureStoreAdapter } from '../../../client-sdk/src/secureStore';
import { base64ToBytes, decryptRecord } from '../../../client-crypto/src';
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
  StorageDeps,
} from '../storage';

jest.mock('expo-crypto', () => ({
  getRandomBytes: (len: number) =>
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    new Uint8Array(require('node:crypto').randomBytes(len)),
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

describe('Encrypted local storage & v1->v2 migration', () => {
  it('defaults all reminder settings to false', () => {
    expect(DEFAULT_REMINDER_SETTINGS.periodAlertEnabled).toBe(false);
    expect(DEFAULT_REMINDER_SETTINGS.dailyLogEnabled).toBe(false);
    expect(DEFAULT_REMINDER_SETTINGS.reliefReminderEnabled).toBe(false);
    expect(INITIAL_PERSISTED_DATA.consent).toBeNull();
    expect(INITIAL_PERSISTED_DATA.ageGate).toBeNull();
  });

  it('encrypts persisted state at rest and never exposes plaintext health data', async () => {
    const kv = createMemoryKvStore();
    const secure = new MemorySecureStoreAdapter();
    const deps: StorageDeps = { kvStore: kv, secureStore: secure };

    const sample: PersistedFlowlyData = {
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
          notes: 'Sensitive-Secret-Cycle-Note',
        },
      },
      reminderSettings: { ...DEFAULT_REMINDER_SETTINGS },
      completedSwaps: ['swap-1'],
    };

    await savePersistedData(sample, deps);

    const rawV2 = kv.map.get(STORAGE_KEY_V2);
    expect(rawV2).toBeDefined();
    expect(kv.map.get(STORAGE_KEY_V1)).toBeUndefined();
    expect(rawV2).not.toContain('Sensitive-Secret-Cycle-Note');
    expect(rawV2).not.toContain('Cramps');
    expect(rawV2).not.toContain('2026-12-01');

    const storedKey = await secure.getItem(LOCAL_KEY_ALIAS);
    expect(storedKey).toBeTruthy();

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
    // Legacy v1 removed only after verified v2 write
    expect(kv.map.get(STORAGE_KEY_V1)).toBeUndefined();
    expect(kv.map.get(STORAGE_KEY_V2)).toBeDefined();
    expect(kv.map.get(STORAGE_KEY_V2)).not.toContain('Legacy-Migrated-Note');
    // Pre-existing users without a consent record must still trigger first-launch consent
    expect(migrated.consent).toBeNull();
    expect(migrated.ageGate).toBeNull();
  });

  it('preserves v1 intact if encrypted v2 verification or key storage fails', async () => {
    const legacyPayload = JSON.stringify({
      version: 1,
      hasCompletedOnboarding: true,
      periods: [{ id: 'keep-me', startDate: '2026-11-15' }],
      dailyLogs: {},
    });
    const kv = createMemoryKvStore({ [STORAGE_KEY_V1]: legacyPayload });
    const failingSecure: MemorySecureStoreAdapter = new MemorySecureStoreAdapter();
    jest.spyOn(failingSecure, 'setItem').mockRejectedValue(new Error('Keystore locked'));

    const recovered = await loadPersistedData({
      kvStore: kv,
      secureStore: failingSecure,
    });

    expect(recovered.periods[0]?.id).toBe('keep-me');
    expect(kv.map.get(STORAGE_KEY_V1)).toBe(legacyPayload);
    expect(kv.map.get(STORAGE_KEY_V2)).toBeUndefined();
  });

  it('detects ciphertext tampering in v2 and clears keys/blobs on clearPersistedData', async () => {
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

    const parsed = JSON.parse(kv.map.get(STORAGE_KEY_V2)!);
    // Flip a character inside ciphertextB64
    const ct: string = parsed.ciphertextB64;
    parsed.ciphertextB64 = (ct[0] === 'A' ? 'B' : 'A') + ct.slice(1);
    kv.map.set(STORAGE_KEY_V2, JSON.stringify(parsed));

    const keyB64 = await secure.getItem(LOCAL_KEY_ALIAS);
    expect(() =>
      decryptRecord(base64ToBytes(keyB64!), 'local-device', parsed)
    ).toThrow();

    const loaded = await loadPersistedData(deps);
    expect(loaded).toEqual(INITIAL_PERSISTED_DATA);

    await clearPersistedData(deps);
    expect(kv.map.get(STORAGE_KEY_V2)).toBeUndefined();
    expect(kv.map.get(STORAGE_KEY_V1)).toBeUndefined();
    expect(await secure.getItem(LOCAL_KEY_ALIAS)).toBeNull();
  });
});
