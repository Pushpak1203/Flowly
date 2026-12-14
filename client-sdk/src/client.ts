import {
  WrappedKeyEnvelope,
  base64ToBytes,
  bytesToBase64,
  decryptRecord,
  deriveAuthSecret,
  encryptRecord,
  generateDek,
  generateRecoveryKey,
  unwrapDekWithPassphrase,
  unwrapDekWithRecoveryKey,
  wrapDekWithPassphrase,
  wrapDekWithRecoveryKey,
} from '../../client-crypto/src';
import {
  ExpoSecureStoreAdapter,
  SecureKeyValueStore,
} from './secureStore';

export type SyncStateKind =
  | 'disabled'
  | 'unverified'
  | 'locked'
  | 'syncing'
  | 'synced'
  | 'offline_queued'
  | 'error';

export interface SyncStatusSnapshot {
  state: SyncStateKind;
  encryptionActive: boolean;
  emailVerified: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  userId: string | null;
}

export interface QueuedMutation<T = unknown> {
  recordId: string;
  schemaVersion: number;
  baseVersion: number;
  deleted: boolean;
  plaintext: T;
  attempts: number;
}

export interface CachedRecordEntry<T = unknown> {
  recordId: string;
  version: number;
  deleted: boolean;
  updatedAt: string;
  data: T;
}

export interface DeviceSummary {
  id: string;
  label: string;
  lastSeenAt: string;
  revokedAt: string | null;
  createdAt: string;
  isCurrent: boolean;
}

const KEYS = {
  ACCESS_TOKEN: 'flowly_sec_access_token',
  REFRESH_TOKEN: 'flowly_sec_refresh_token',
  USER_ID: 'flowly_sec_user_id',
  DEVICE_ID: 'flowly_sec_device_id',
  EMAIL_VERIFIED: 'flowly_sec_email_verified',
  DEK_B64: 'flowly_sec_dek_b64',
  SYNC_CURSOR: 'flowly_sec_sync_cursor',
  OFFLINE_QUEUE_ENC: 'flowly_sec_queue_enc',
  LOCAL_CACHE_ENC: 'flowly_sec_cache_enc',
  LAST_SYNCED_AT: 'flowly_sec_last_synced',
} as const;

export interface FlowlyClientOptions {
  baseUrl: string;
  secureStore?: SecureKeyValueStore;
  fetchImpl?: typeof fetch;
}

export class FlowlySyncClient {
  private readonly baseUrl: string;
  private readonly secureStore: SecureKeyValueStore;
  private readonly fetchFn: typeof fetch;
  private refreshInFlight: Promise<boolean> | null = null;
  private readonly listeners = new Set<(s: SyncStatusSnapshot) => void>();

  private status: SyncStatusSnapshot = {
    state: 'disabled',
    encryptionActive: false,
    emailVerified: false,
    pendingCount: 0,
    lastSyncedAt: null,
    lastError: null,
    userId: null,
  };

  constructor(options: FlowlyClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.secureStore = options.secureStore ?? new ExpoSecureStoreAdapter();
    this.fetchFn = options.fetchImpl ?? fetch;
  }

  getStatus(): SyncStatusSnapshot {
    return { ...this.status };
  }

  subscribe(listener: (s: SyncStatusSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setStatus(patch: Partial<SyncStatusSnapshot>) {
    this.status = { ...this.status, ...patch };
    const snap = this.getStatus();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  async initialize(): Promise<SyncStatusSnapshot> {
    const [userId, accessToken, dekB64, verifiedStr, lastSynced] =
      await Promise.all([
        this.secureStore.getItem(KEYS.USER_ID),
        this.secureStore.getItem(KEYS.ACCESS_TOKEN),
        this.secureStore.getItem(KEYS.DEK_B64),
        this.secureStore.getItem(KEYS.EMAIL_VERIFIED),
        this.secureStore.getItem(KEYS.LAST_SYNCED_AT),
      ]);

    if (!userId || !accessToken) {
      this.setStatus({
        state: 'disabled',
        encryptionActive: false,
        emailVerified: false,
        userId: null,
        lastSyncedAt: null,
      });
      return this.getStatus();
    }

    const emailVerified = verifiedStr === 'true';
    const encryptionActive = Boolean(dekB64);
    const queue = encryptionActive ? await this.loadQueue(userId) : [];

    let state: SyncStateKind = 'synced';
    if (!emailVerified) state = 'unverified';
    else if (!encryptionActive) state = 'locked';
    else if (queue.length > 0) state = 'offline_queued';

    this.setStatus({
      state,
      encryptionActive,
      emailVerified,
      pendingCount: queue.length,
      lastSyncedAt: lastSynced,
      userId,
      lastError: null,
    });
    return this.getStatus();
  }

  async register(input: {
    email: string;
    loginPassword: string;
    deviceLabel?: string;
  }): Promise<{ message: string }> {
    // Never transmit raw login password: derive domain-separated authSecret on device
    const authSecret = deriveAuthSecret(input.loginPassword, input.email);
    const res = await this.rawRequest('/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: input.email.trim().toLowerCase(),
        password: authSecret,
        consentVersion: 'dpdp-v1',
        deviceLabel: input.deviceLabel ?? 'Flowly Mobile',
      }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error ?? 'Registration failed');
    }
    return (await res.json()) as { message: string };
  }

  async verifyEmail(token: string): Promise<void> {
    const res = await this.rawRequest('/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error ?? 'Email verification failed');
    }
    await this.secureStore.setItem(KEYS.EMAIL_VERIFIED, 'true');
    await this.initialize();
  }

  async login(input: {
    email: string;
    loginPassword: string;
    deviceLabel?: string;
    totpCode?: string;
  }): Promise<{ mfaRequired: boolean; emailVerified?: boolean }> {
    const authSecret = deriveAuthSecret(input.loginPassword, input.email);
    const res = await this.rawRequest('/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: input.email.trim().toLowerCase(),
        password: authSecret,
        deviceLabel: input.deviceLabel ?? 'Flowly Mobile',
        ...(input.totpCode ? { totpCode: input.totpCode } : {}),
      }),
    });

    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error ?? 'Sign in failed');
    }

    const data = (await res.json()) as
      | { mfaRequired: true }
      | {
          mfaRequired: false;
          accessToken: string;
          refreshToken: string;
          user: { id: string; emailVerified: boolean; totpEnabled: boolean };
          deviceId: string;
        };

    if (data.mfaRequired) {
      return { mfaRequired: true };
    }

    await Promise.all([
      this.secureStore.setItem(KEYS.ACCESS_TOKEN, data.accessToken),
      this.secureStore.setItem(KEYS.REFRESH_TOKEN, data.refreshToken),
      this.secureStore.setItem(KEYS.USER_ID, data.user.id),
      this.secureStore.setItem(KEYS.DEVICE_ID, data.deviceId),
      this.secureStore.setItem(
        KEYS.EMAIL_VERIFIED,
        String(data.user.emailVerified)
      ),
    ]);

    await this.initialize();
    return { mfaRequired: false, emailVerified: data.user.emailVerified };
  }

  /**
   * Generates a fresh 256-bit DEK and Recovery Key on-device, wraps the DEK
   * with both the user's E2EE passphrase and the Recovery Key, uploads ONLY the
   * wrapped DEKs, and stores the active DEK exclusively in expo-secure-store.
   */
  async setupEncryption(e2eePassphrase: string): Promise<{
    recoveryKeyFormatted: string;
  }> {
    const userId = await this.secureStore.getItem(KEYS.USER_ID);
    if (!userId) throw new Error('Sign in before setting up encryption');

    const dek = generateDek();
    const recovery = generateRecoveryKey();

    const passEnvelope = await wrapDekWithPassphrase(
      dek,
      e2eePassphrase,
      userId
    );
    const rkEnvelope = wrapDekWithRecoveryKey(dek, recovery.formatted, userId);

    const res = await this.authenticatedFetch('/v1/keys', {
      method: 'PUT',
      body: JSON.stringify({ keys: [passEnvelope, rkEnvelope] }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error ?? 'Failed to store wrapped encryption keys');
    }

    await this.secureStore.setItem(KEYS.DEK_B64, bytesToBase64(dek));
    dek.fill(0);
    await this.initialize();

    return { recoveryKeyFormatted: recovery.formatted };
  }

  async unlockWithPassphrase(e2eePassphrase: string): Promise<void> {
    const userId = await this.secureStore.getItem(KEYS.USER_ID);
    if (!userId) throw new Error('Not signed in');

    const res = await this.authenticatedFetch('/v1/keys', { method: 'GET' });
    if (!res.ok) throw new Error('Could not fetch wrapped keys');
    const data = (await res.json()) as { keys: WrappedKeyEnvelope[] };
    const passEnvelope = data.keys.find((k) => k.keyType === 'passphrase');
    if (!passEnvelope) throw new Error('No passphrase key found on account');

    const dek = await unwrapDekWithPassphrase(
      passEnvelope,
      e2eePassphrase,
      userId
    );
    await this.secureStore.setItem(KEYS.DEK_B64, bytesToBase64(dek));
    dek.fill(0);
    await this.initialize();
  }

  async unlockWithRecoveryKey(recoveryKeyFormatted: string): Promise<void> {
    const userId = await this.secureStore.getItem(KEYS.USER_ID);
    if (!userId) throw new Error('Not signed in');

    const res = await this.authenticatedFetch('/v1/keys', { method: 'GET' });
    if (!res.ok) throw new Error('Could not fetch wrapped keys');
    const data = (await res.json()) as { keys: WrappedKeyEnvelope[] };
    const rkEnvelope = data.keys.find((k) => k.keyType === 'recovery');
    if (!rkEnvelope) throw new Error('No recovery key found on account');

    const dek = unwrapDekWithRecoveryKey(
      rkEnvelope,
      recoveryKeyFormatted,
      userId
    );
    await this.secureStore.setItem(KEYS.DEK_B64, bytesToBase64(dek));
    dek.fill(0);
    await this.initialize();
  }

  /**
   * Single-flight refresh: concurrent 401 calls share one in-flight refresh request
   * so we never trigger server-side refresh token reuse revocation.
   */
  async refreshSession(): Promise<boolean> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }

    this.refreshInFlight = (async () => {
      try {
        const refreshToken = await this.secureStore.getItem(KEYS.REFRESH_TOKEN);
        if (!refreshToken) return false;
        const res = await this.rawRequest('/v1/auth/refresh', {
          method: 'POST',
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) {
          return false;
        }
        const data = (await res.json()) as {
          accessToken: string;
          refreshToken: string;
        };
        await Promise.all([
          this.secureStore.setItem(KEYS.ACCESS_TOKEN, data.accessToken),
          this.secureStore.setItem(KEYS.REFRESH_TOKEN, data.refreshToken),
        ]);
        return true;
      } catch {
        return false;
      } finally {
        this.refreshInFlight = null;
      }
    })();

    return this.refreshInFlight;
  }

  async authenticatedFetch(
    path: string,
    init: RequestInit = {}
  ): Promise<Response> {
    const token = await this.secureStore.getItem(KEYS.ACCESS_TOKEN);
    const headers = new Headers(init.headers);
    headers.set('content-type', 'application/json');
    if (token) {
      headers.set('authorization', `Bearer ${token}`);
    }

    let response = await this.fetchFn(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });

    if (response.status === 401) {
      const refreshed = await this.refreshSession();
      if (refreshed) {
        const nextToken = await this.secureStore.getItem(KEYS.ACCESS_TOKEN);
        const retryHeaders = new Headers(init.headers);
        retryHeaders.set('content-type', 'application/json');
        if (nextToken) {
          retryHeaders.set('authorization', `Bearer ${nextToken}`);
        }
        response = await this.fetchFn(`${this.baseUrl}${path}`, {
          ...init,
          headers: retryHeaders,
        });
      }
    }

    return response;
  }

  async enqueueAndSync<T>(mutation: {
    recordId: string;
    schemaVersion?: number;
    deleted?: boolean;
    plaintext: T;
  }): Promise<void> {
    const userId = await this.secureStore.getItem(KEYS.USER_ID);
    const dekB64 = await this.secureStore.getItem(KEYS.DEK_B64);
    if (!userId || !dekB64) return;

    const cache = await this.loadCache(userId);
    const baseVersion = cache[mutation.recordId]?.version ?? 0;

    const queue = await this.loadQueue(userId);
    const filtered = queue.filter((q) => q.recordId !== mutation.recordId);
    filtered.push({
      recordId: mutation.recordId,
      schemaVersion: mutation.schemaVersion ?? 1,
      baseVersion,
      deleted: mutation.deleted ?? false,
      plaintext: mutation.plaintext,
      attempts: 0,
    });
    await this.saveQueue(userId, filtered);

    await this.updateCacheEntry(userId, {
      recordId: mutation.recordId,
      version: baseVersion,
      deleted: mutation.deleted ?? false,
      updatedAt: new Date().toISOString(),
      data: mutation.plaintext,
    });

    this.setStatus({
      pendingCount: filtered.length,
      state: 'offline_queued',
    });

    await this.flushSync();
  }

  async flushSync(): Promise<{ synced: boolean; pulledCount: number }> {
    const userId = await this.secureStore.getItem(KEYS.USER_ID);
    const dekB64 = await this.secureStore.getItem(KEYS.DEK_B64);
    if (!userId || !dekB64) {
      return { synced: false, pulledCount: 0 };
    }
    const dek = base64ToBytes(dekB64);

    this.setStatus({ state: 'syncing', lastError: null });

    try {
      let queue = await this.loadQueue(userId);

      if (queue.length > 0) {
        const encryptedItems = queue.map((q) => {
          const enc = encryptRecord(
            dek,
            userId,
            q.recordId,
            q.plaintext,
            q.schemaVersion
          );
          return {
            recordId: q.recordId,
            ciphertextB64: enc.ciphertextB64,
            nonceB64: enc.nonceB64,
            schemaVersion: q.schemaVersion,
            baseVersion: q.baseVersion,
            deleted: q.deleted,
          };
        });

        const pushRes = await this.authenticatedFetch('/v1/sync/push', {
          method: 'POST',
          body: JSON.stringify({ records: encryptedItems }),
        });

        if (!pushRes.ok) {
          throw new Error(`Sync push failed (${pushRes.status})`);
        }

        const pushBody = (await pushRes.json()) as {
          accepted: {
            recordId: string;
            version: number;
            serverSeq: number;
            updatedAt: string;
          }[];
          conflicts: {
            recordId: string;
            serverRecord: {
              recordId: string;
              ciphertextB64: string;
              nonceB64: string;
              schemaVersion: number;
              version: number;
              updatedAt: string;
              deleted: boolean;
            };
          }[];
        };

        const cache = await this.loadCache(userId);
        const acceptedIds = new Set(pushBody.accepted.map((a) => a.recordId));

        for (const acc of pushBody.accepted) {
          const existing = cache[acc.recordId];
          if (existing) {
            existing.version = acc.version;
            existing.updatedAt = acc.updatedAt;
          }
        }

        // Deterministic conflict handling: re-base local mutation onto latest server version
        const nextQueue: QueuedMutation[] = [];
        for (const item of queue) {
          if (acceptedIds.has(item.recordId)) continue;
          const conflict = pushBody.conflicts.find(
            (c) => c.recordId === item.recordId
          );
          if (conflict) {
            nextQueue.push({
              ...item,
              baseVersion: conflict.serverRecord.version,
              attempts: item.attempts + 1,
            });
          } else {
            nextQueue.push({ ...item, attempts: item.attempts + 1 });
          }
        }

        await this.saveCache(userId, cache);
        await this.saveQueue(userId, nextQueue);
        queue = nextQueue;
      }

      // Incremental cursor-based pull
      let cursor = Number(
        (await this.secureStore.getItem(KEYS.SYNC_CURSOR)) ?? '0'
      );
      let hasMore = true;
      let pulledCount = 0;
      const cache = await this.loadCache(userId);

      while (hasMore) {
        const pullRes = await this.authenticatedFetch(
          `/v1/sync/pull?cursor=${cursor}&limit=50`,
          { method: 'GET' }
        );
        if (!pullRes.ok) {
          throw new Error(`Sync pull failed (${pullRes.status})`);
        }
        const pullData = (await pullRes.json()) as {
          records: {
            recordId: string;
            ciphertextB64: string;
            nonceB64: string;
            schemaVersion: number;
            version: number;
            serverSeq: number;
            updatedAt: string;
            deleted: boolean;
          }[];
          nextCursor: number;
          hasMore: boolean;
        };

        for (const rec of pullData.records) {
          pulledCount += 1;
          const decrypted = decryptRecord(dek, userId, {
            recordId: rec.recordId,
            ciphertextB64: rec.ciphertextB64,
            nonceB64: rec.nonceB64,
            schemaVersion: rec.schemaVersion,
          });
          cache[rec.recordId] = {
            recordId: rec.recordId,
            version: rec.version,
            deleted: rec.deleted,
            updatedAt: rec.updatedAt,
            data: decrypted,
          };
        }

        cursor = pullData.nextCursor;
        hasMore = pullData.hasMore;
      }

      await this.saveCache(userId, cache);
      await this.secureStore.setItem(KEYS.SYNC_CURSOR, String(cursor));
      const nowIso = new Date().toISOString();
      await this.secureStore.setItem(KEYS.LAST_SYNCED_AT, nowIso);

      this.setStatus({
        state: queue.length > 0 ? 'offline_queued' : 'synced',
        pendingCount: queue.length,
        lastSyncedAt: nowIso,
        lastError: null,
      });

      return { synced: queue.length === 0, pulledCount };
    } catch (err) {
      const queue = await this.loadQueue(userId);
      const msg = err instanceof Error ? err.message : 'Sync failed';
      this.setStatus({
        state: queue.length > 0 ? 'offline_queued' : 'error',
        pendingCount: queue.length,
        lastError: msg,
      });
      return { synced: false, pulledCount: 0 };
    } finally {
      dek.fill(0);
    }
  }

  async getDecryptedCachedRecords<T = unknown>(): Promise<
    Record<string, CachedRecordEntry<T>>
  > {
    const userId = await this.secureStore.getItem(KEYS.USER_ID);
    if (!userId) return {};
    return (await this.loadCache(userId)) as Record<string, CachedRecordEntry<T>>;
  }

  async listDevices(): Promise<DeviceSummary[]> {
    const res = await this.authenticatedFetch('/v1/devices', { method: 'GET' });
    if (!res.ok) throw new Error('Unable to load devices');
    const data = (await res.json()) as { devices: DeviceSummary[] };
    return data.devices;
  }

  async revokeDevice(deviceId: string): Promise<void> {
    const res = await this.authenticatedFetch(`/v1/devices/${deviceId}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Unable to revoke device');
  }

  async logout(): Promise<void> {
    try {
      await this.authenticatedFetch('/v1/auth/logout', { method: 'POST' });
    } catch {
      // Clear local secrets regardless of network status
    }
    await this.clearLocalSecrets();
  }

  async logoutAll(): Promise<void> {
    await this.authenticatedFetch('/v1/auth/logout-all', { method: 'POST' });
    await this.clearLocalSecrets();
  }

  async deleteCloudAccount(
    email: string,
    loginPassword: string
  ): Promise<void> {
    const authSecret = deriveAuthSecret(loginPassword, email);
    const res = await this.authenticatedFetch('/v1/account', {
      method: 'DELETE',
      body: JSON.stringify({
        password: authSecret,
        confirmation: 'DELETE MY FLOWLY DATA',
      }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error ?? 'Account deletion failed');
    }
    await this.clearLocalSecrets();
  }

  private async clearLocalSecrets(): Promise<void> {
    await Promise.all(
      Object.values(KEYS).map((k) => this.secureStore.deleteItem(k))
    );
    this.setStatus({
      state: 'disabled',
      encryptionActive: false,
      emailVerified: false,
      pendingCount: 0,
      lastSyncedAt: null,
      lastError: null,
      userId: null,
    });
  }

  private async loadQueue(userId: string): Promise<QueuedMutation[]> {
    const raw = await this.secureStore.getItem(KEYS.OFFLINE_QUEUE_ENC);
    const dekB64 = await this.secureStore.getItem(KEYS.DEK_B64);
    if (!raw || !dekB64) return [];
    try {
      const dek = base64ToBytes(dekB64);
      const parsed = JSON.parse(raw) as {
        ciphertextB64: string;
        nonceB64: string;
        schemaVersion: number;
      };
      return decryptRecord<QueuedMutation[]>(dek, userId, {
        recordId: 'local-offline-queue',
        ciphertextB64: parsed.ciphertextB64,
        nonceB64: parsed.nonceB64,
        schemaVersion: parsed.schemaVersion,
      });
    } catch {
      return [];
    }
  }

  private async saveQueue(
    userId: string,
    queue: QueuedMutation[]
  ): Promise<void> {
    const dekB64 = await this.secureStore.getItem(KEYS.DEK_B64);
    if (!dekB64) return;
    const dek = base64ToBytes(dekB64);
    const enc = encryptRecord(dek, userId, 'local-offline-queue', queue, 1);
    await this.secureStore.setItem(KEYS.OFFLINE_QUEUE_ENC, JSON.stringify(enc));
  }

  private async loadCache(
    userId: string
  ): Promise<Record<string, CachedRecordEntry>> {
    const raw = await this.secureStore.getItem(KEYS.LOCAL_CACHE_ENC);
    const dekB64 = await this.secureStore.getItem(KEYS.DEK_B64);
    if (!raw || !dekB64) return {};
    try {
      const dek = base64ToBytes(dekB64);
      const parsed = JSON.parse(raw) as {
        ciphertextB64: string;
        nonceB64: string;
        schemaVersion: number;
      };
      return decryptRecord<Record<string, CachedRecordEntry>>(dek, userId, {
        recordId: 'local-encrypted-cache',
        ciphertextB64: parsed.ciphertextB64,
        nonceB64: parsed.nonceB64,
        schemaVersion: parsed.schemaVersion,
      });
    } catch {
      return {};
    }
  }

  private async saveCache(
    userId: string,
    cache: Record<string, CachedRecordEntry>
  ): Promise<void> {
    const dekB64 = await this.secureStore.getItem(KEYS.DEK_B64);
    if (!dekB64) return;
    const dek = base64ToBytes(dekB64);
    const enc = encryptRecord(dek, userId, 'local-encrypted-cache', cache, 1);
    await this.secureStore.setItem(KEYS.LOCAL_CACHE_ENC, JSON.stringify(enc));
  }

  private async updateCacheEntry(
    userId: string,
    entry: CachedRecordEntry
  ): Promise<void> {
    const cache = await this.loadCache(userId);
    cache[entry.recordId] = entry;
    await this.saveCache(userId, cache);
  }

  private async rawRequest(path: string, init: RequestInit): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set('content-type', 'application/json');
    return this.fetchFn(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });
  }
}
