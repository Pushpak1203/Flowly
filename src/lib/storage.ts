import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  EncryptedRecordPayload,
  base64ToBytes,
  bytesToBase64,
  decryptRecord,
  encryptRecord,
  generateDek,
} from '../../client-crypto/src';
import {
  ExpoSecureStoreAdapter,
  SecureKeyValueStore,
} from '../../client-sdk/src/secureStore';
import { POLICY_VERSION } from '../content/legal';
import { PeriodRecord } from './prediction';

export type FlowLevel = 'Light' | 'Medium' | 'Heavy';
export type MoodId = 'Calm' | 'Happy' | 'Tired' | 'Sensitive' | 'Low';

export interface DailyLog {
  date: string; // YYYY-MM-DD
  flow?: FlowLevel | null;
  symptoms: string[];
  mood?: MoodId | null;
  painLevel?: number | null; // 1..10
  notes?: string;
}

export interface ReminderSettings {
  periodAlertEnabled: boolean;
  periodDaysBefore: 1 | 2 | 3 | 4 | 5;
  dailyLogEnabled: boolean;
  dailyLogHour: number; // 0..23
  dailyLogMinute: number; // 0..59
  reliefReminderEnabled: boolean;
}

export const CURRENT_POLICY_VERSION = POLICY_VERSION;

export interface ConsentRecord {
  policyVersion: string;
  coreProcessingAccepted: boolean;
  remindersAccepted: boolean;
  syncAccepted: boolean;
  updatedAt: string; // ISO timestamp
}

export interface PersistedFlowlyData {
  version: 2;
  consent: ConsentRecord | null;
  hasCompletedOnboarding: boolean;
  defaultCycleLength: number;
  defaultPeriodLength: number;
  periods: PeriodRecord[];
  dailyLogs: Record<string, DailyLog>;
  reminderSettings: ReminderSettings;
  showFertileWindow: boolean;
  completedSwaps: string[];
}

export const STORAGE_KEY_V1 = '@flowly/state/v1';
export const STORAGE_KEY_V2 = '@flowly/state/v2';
export const LOCAL_KEY_ALIAS = 'flowly_local_state_key_v1';

const LOCAL_AAD_USER = 'local-device';
const LOCAL_AAD_RECORD = 'flowly-state';
const LOCAL_SCHEMA_VERSION = 2;

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  periodAlertEnabled: false,
  periodDaysBefore: 2,
  dailyLogEnabled: false,
  dailyLogHour: 20,
  dailyLogMinute: 0,
  reliefReminderEnabled: false,
};

export const INITIAL_PERSISTED_DATA: PersistedFlowlyData = {
  version: 2,
  consent: null,
  hasCompletedOnboarding: false,
  defaultCycleLength: 28,
  defaultPeriodLength: 5,
  periods: [],
  dailyLogs: {},
  reminderSettings: DEFAULT_REMINDER_SETTINGS,
  showFertileWindow: false,
  completedSwaps: [],
};

export interface StorageDeps {
  kvStore?: {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
    getAllKeys?: () => Promise<readonly string[]>;
  };
  secureStore?: SecureKeyValueStore;
}

function getDeps(deps?: StorageDeps) {
  return {
    kv: deps?.kvStore ?? AsyncStorage,
    secure: deps?.secureStore ?? new ExpoSecureStoreAdapter(),
  };
}

function normalizePersistedData(
  parsed: Partial<PersistedFlowlyData> & { version?: number; ageGate?: unknown }
): PersistedFlowlyData {
  // Legacy installs may include an obsolete ageGate property; strip it cleanly on load.
  const consent =
    parsed.consent && typeof parsed.consent.policyVersion === 'string'
      ? {
          policyVersion: parsed.consent.policyVersion,
          coreProcessingAccepted: Boolean(parsed.consent.coreProcessingAccepted),
          remindersAccepted: Boolean(parsed.consent.remindersAccepted),
          syncAccepted: Boolean(parsed.consent.syncAccepted),
          updatedAt:
            typeof parsed.consent.updatedAt === 'string'
              ? parsed.consent.updatedAt
              : new Date().toISOString(),
        }
      : null;

  return {
    version: 2,
    consent,
    hasCompletedOnboarding: Boolean(parsed.hasCompletedOnboarding),
    defaultCycleLength:
      typeof parsed.defaultCycleLength === 'number'
        ? parsed.defaultCycleLength
        : 28,
    defaultPeriodLength:
      typeof parsed.defaultPeriodLength === 'number'
        ? parsed.defaultPeriodLength
        : 5,
    periods: Array.isArray(parsed.periods) ? parsed.periods : [],
    dailyLogs:
      parsed.dailyLogs && typeof parsed.dailyLogs === 'object'
        ? parsed.dailyLogs
        : {},
    reminderSettings: {
      ...DEFAULT_REMINDER_SETTINGS,
      ...(parsed.reminderSettings ?? {}),
    },
    showFertileWindow: Boolean(parsed.showFertileWindow),
    completedSwaps: Array.isArray(parsed.completedSwaps)
      ? parsed.completedSwaps
      : [],
  };
}

async function getOrCreateLocalKey(
  secure: SecureKeyValueStore
): Promise<Uint8Array> {
  const existing = await secure.getItem(LOCAL_KEY_ALIAS);
  if (existing) {
    const bytes = base64ToBytes(existing);
    if (bytes.length === 32) return bytes;
  }
  const key = generateDek();
  await secure.setItem(LOCAL_KEY_ALIAS, bytesToBase64(key));
  return key;
}

export type StorageDecryptionReason = 'missing_key' | 'corrupt_blob';

export class StorageDecryptionError extends Error {
  readonly reason: StorageDecryptionReason;
  constructor(reason: StorageDecryptionReason, message: string) {
    super(message);
    this.name = 'StorageDecryptionError';
    this.reason = reason;
  }
}

async function decryptV2Envelope(
  rawV2: string,
  secure: SecureKeyValueStore
): Promise<PersistedFlowlyData> {
  const keyB64 = await secure.getItem(LOCAL_KEY_ALIAS);
  if (!keyB64) {
    throw new StorageDecryptionError(
      'missing_key',
      'Local encryption key missing from SecureStore'
    );
  }
  const keyBytes = base64ToBytes(keyB64);
  try {
    const envelope = JSON.parse(rawV2) as EncryptedRecordPayload;
    const decrypted = decryptRecord<Partial<PersistedFlowlyData>>(
      keyBytes,
      LOCAL_AAD_USER,
      envelope
    );
    return normalizePersistedData(decrypted);
  } catch (err) {
    if (err instanceof StorageDecryptionError) throw err;
    throw new StorageDecryptionError(
      'corrupt_blob',
      err instanceof Error ? err.message : 'Unable to decrypt local data'
    );
  } finally {
    keyBytes.fill(0);
  }
}

/**
 * Loads encrypted local state from @flowly/state/v2. If a legacy plaintext
 * @flowly/state/v1 blob exists, migrates it safely: encrypts to v2, verifies v2
 * decrypts and matches, and ONLY THEN deletes v1.
 * Throws StorageDecryptionError if v2 exists and cannot be decrypted (never
 * returns empty state or overwrites v2).
 */
export async function loadPersistedData(
  deps?: StorageDeps
): Promise<PersistedFlowlyData> {
  const { kv, secure } = getDeps(deps);

  const rawV2 = await kv.getItem(STORAGE_KEY_V2);
  if (rawV2) {
    try {
      const data = await decryptV2Envelope(rawV2, secure);
      // If v1 remained after an interrupted prior cleanup, remove it now that v2 verified
      const leftoverV1 = await kv.getItem(STORAGE_KEY_V1);
      if (leftoverV1) {
        await kv.removeItem(STORAGE_KEY_V1);
      }
      return data;
    } catch (err) {
      // Only fall back if an intact v1 backup remained from an interrupted migration
      const fallbackV1 = await kv.getItem(STORAGE_KEY_V1);
      if (fallbackV1) {
        try {
          return normalizePersistedData(
            JSON.parse(fallbackV1) as Partial<PersistedFlowlyData>
          );
        } catch {
          // If fallback v1 is also unreadable, surface the decryption error
        }
      }
      if (err instanceof StorageDecryptionError) {
        throw err;
      }
      throw new StorageDecryptionError(
        'corrupt_blob',
        err instanceof Error ? err.message : 'Unable to decrypt local data'
      );
    }
  }

  const rawV1 = await kv.getItem(STORAGE_KEY_V1);
  if (rawV1) {
    let parsedV1: Partial<PersistedFlowlyData>;
    try {
      parsedV1 = JSON.parse(rawV1) as Partial<PersistedFlowlyData>;
    } catch {
      return INITIAL_PERSISTED_DATA;
    }
    const normalized = normalizePersistedData(parsedV1);
    try {
      await savePersistedData(normalized, deps);
      const writtenV2 = await kv.getItem(STORAGE_KEY_V2);
      if (!writtenV2) {
        throw new Error('v2 write verification failed');
      }
      const verified = await decryptV2Envelope(writtenV2, secure);
      if (
        verified.periods.length !== normalized.periods.length ||
        Object.keys(verified.dailyLogs).length !==
          Object.keys(normalized.dailyLogs).length
      ) {
        throw new Error('v2 migrated payload mismatch');
      }
      await kv.removeItem(STORAGE_KEY_V1);
    } catch {
      // Preserve v1 intact if encryption or verification fails
    }
    return normalized;
  }

  return INITIAL_PERSISTED_DATA;
}

export async function savePersistedData(
  data: PersistedFlowlyData,
  deps?: StorageDeps
): Promise<void> {
  const { kv, secure } = getDeps(deps);
  const keyBytes = await getOrCreateLocalKey(secure);
  try {
    const payload = encryptRecord(
      keyBytes,
      LOCAL_AAD_USER,
      LOCAL_AAD_RECORD,
      data,
      LOCAL_SCHEMA_VERSION
    );
    await kv.setItem(STORAGE_KEY_V2, JSON.stringify(payload));
  } finally {
    keyBytes.fill(0);
  }
}

export const EXPORT_SCHEMA_VERSION = 2;

export interface FlowlyJsonExportPayload {
  schemaVersion: number;
  exportedAt: string;
  app: 'Flowly';
  privacyNote: string;
  schemaDescription: Record<string, string>;
  data: PersistedFlowlyData;
}

/**
 * Removes any temporary flowly-export-* files from private cache and legacy
 * documents directories so plaintext health exports never linger on disk.
 */
export async function cleanupCachedExportFiles(): Promise<number> {
  let deleted = 0;
  if (typeof Directory !== 'function') {
    return deleted;
  }
  const dirs = [Paths?.cache, Paths?.document].filter(Boolean);
  for (const dirTarget of dirs) {
    try {
      const dir = new Directory(dirTarget as any);
      const entries = dir.list();
      for (const entry of entries) {
        const name = (entry as { name?: string }).name ?? '';
        if (/^flowly-export-.*\.(json|csv)$/i.test(name)) {
          try {
            entry.delete();
            deleted += 1;
          } catch {
            // Ignore individual entry deletion errors
          }
        }
      }
    } catch {
      // Ignore missing directory or unsupported filesystem calls
    }
  }
  return deleted;
}

export async function clearPersistedData(deps?: StorageDeps): Promise<void> {
  const { kv, secure } = getDeps(deps);
  const keysToRemove = new Set<string>([STORAGE_KEY_V2, STORAGE_KEY_V1]);
  if (typeof kv.getAllKeys === 'function') {
    try {
      const allKeys = await kv.getAllKeys();
      for (const k of allKeys) {
        if (k.startsWith('@flowly/') || k.startsWith('flowly')) {
          keysToRemove.add(k);
        }
      }
    } catch {
      // Fallback to deleting known keys
    }
  }
  await Promise.all([
    ...Array.from(keysToRemove).map((k) => kv.removeItem(k)),
    secure.deleteItem(LOCAL_KEY_ALIAS),
    cleanupCachedExportFiles(),
  ]);
}

/**
 * Explicitly projects only safe persisted user-data fields into a portable,
 * self-documented JSON export object. Never copies secrets, passphrases,
 * recovery keys, or session tokens even if present on an input reference.
 */
export function buildFlowlyExportPayload(
  data: PersistedFlowlyData
): FlowlyJsonExportPayload {
  const safeData = normalizePersistedData({
    version: data.version,
    consent: data.consent
      ? {
          policyVersion: data.consent.policyVersion,
          coreProcessingAccepted: data.consent.coreProcessingAccepted,
          remindersAccepted: data.consent.remindersAccepted,
          syncAccepted: data.consent.syncAccepted,
          updatedAt: data.consent.updatedAt,
        }
      : null,
    hasCompletedOnboarding: data.hasCompletedOnboarding,
    defaultCycleLength: data.defaultCycleLength,
    defaultPeriodLength: data.defaultPeriodLength,
    periods: data.periods.map((p) => ({
      id: p.id,
      startDate: p.startDate,
      ...(p.endDate ? { endDate: p.endDate } : {}),
    })),
    dailyLogs: Object.fromEntries(
      Object.entries(data.dailyLogs).map(([dateKey, log]) => [
        dateKey,
        {
          date: log.date,
          ...(log.flow !== undefined ? { flow: log.flow } : {}),
          symptoms: Array.isArray(log.symptoms) ? [...log.symptoms] : [],
          ...(log.mood !== undefined ? { mood: log.mood } : {}),
          ...(log.painLevel !== undefined ? { painLevel: log.painLevel } : {}),
          ...(log.notes !== undefined ? { notes: log.notes } : {}),
        },
      ])
    ),
    reminderSettings: { ...data.reminderSettings },
    showFertileWindow: data.showFertileWindow,
    completedSwaps: [...data.completedSwaps],
  });

  return {
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    app: 'Flowly',
    privacyNote:
      'Exported directly from your device. Contains your decrypted on-device data only; never includes sync passphrases, recovery keys, passwords, or auth tokens.',
    schemaDescription: {
      schemaVersion: 'Export wrapper format version (2).',
      exportedAt: 'ISO-8601 UTC timestamp when this export was created.',
      'data.version': 'Internal persisted store schema version (2).',
      'data.consent':
        'Consent policyVersion, boolean flags (coreProcessingAccepted, remindersAccepted, syncAccepted), and ISO updatedAt timestamp.',
      'data.hasCompletedOnboarding':
        'Boolean indicating whether initial cycle setup completed.',
      'data.defaultCycleLength': 'Default cycle length in days.',
      'data.defaultPeriodLength': 'Default period length in days.',
      'data.periods':
        'Array of period entries { id, startDate (YYYY-MM-DD), endDate? (YYYY-MM-DD) }.',
      'data.dailyLogs':
        'Map keyed by YYYY-MM-DD with { date, flow?, symptoms[], mood?, painLevel? (1-10), notes? }.',
      'data.reminderSettings':
        'Local notification preferences (all off by default).',
      'data.showFertileWindow':
        'Display preference for optional estimated mid-cycle window (off by default).',
      'data.completedSwaps':
        'Array of nutrition craving-swap item IDs checked on this device.',
    },
    data: safeData,
  };
}

export async function exportFlowlyDataAsJson(
  data: PersistedFlowlyData
): Promise<{
  uri: string;
  shared: boolean;
  deletedTempFile: boolean;
  byteLength: number;
}> {
  const payload = buildFlowlyExportPayload(data);
  const jsonString = JSON.stringify(payload, null, 2);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const targetDir = Paths.cache ?? Paths.document;
  const file = new File(targetDir, `flowly-export-${stamp}.json`);
  let shared = false;
  let deletedTempFile = false;

  const deleteTemp = () => {
    try {
      file.delete();
      deletedTempFile = true;
    } catch {
      deletedTempFile = false;
    }
  };

  try {
    file.create({ intermediates: true, overwrite: true });
    await file.write(jsonString);

    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        dialogTitle: 'Export Flowly cycle data',
        UTI: 'public.json',
      });
      shared = true;
    }
  } finally {
    deleteTemp();
  }

  return {
    uri: file.uri,
    shared,
    deletedTempFile,
    byteLength: jsonString.length,
  };
}
