import {
  FlowlySyncClient,
  SyncStatusSnapshot,
} from '../../client-sdk/src';

const DEFAULT_API_URL =
  process.env.EXPO_PUBLIC_SYNC_API_URL ?? 'https://api.flowly.example';

export const syncClient = new FlowlySyncClient({
  baseUrl: DEFAULT_API_URL,
});

export function describeSyncStatus(snap: SyncStatusSnapshot): {
  title: string;
  detail: string;
} {
  switch (snap.state) {
    case 'disabled':
      return {
        title: 'Local-only (Sync off)',
        detail:
          'Your data lives only on this device. Optional encrypted backup is off.',
      };
    case 'unverified':
      return {
        title: 'Email verification pending',
        detail:
          'Verify your email before cloud sync can begin.',
      };
    case 'locked':
      return {
        title: 'Encryption key locked',
        detail:
          'Unlock with your E2EE passphrase or recovery key to resume sync.',
      };
    case 'syncing':
      return {
        title: 'Encrypting & syncing...',
        detail: 'Records are encrypted on-device before upload.',
      };
    case 'offline_queued':
      return {
        title: `Queued offline (${snap.pendingCount})`,
        detail:
          'Encrypted updates are waiting in SecureStore until the server is reachable.',
      };
    case 'error':
      return {
        title: 'Sync paused',
        detail: snap.lastError ?? 'Could not reach sync server.',
      };
    case 'synced':
      return {
        title: 'End-to-end encrypted sync active',
        detail: snap.lastSyncedAt
          ? `Last synced ${new Date(snap.lastSyncedAt).toLocaleString()}. Health entries are encrypted before leaving your device; server sees email, IP hash, sizes & timestamps.`
          : 'Health entries are encrypted before leaving your device; server sees email, IP hash, sizes & timestamps.',
      };
  }
}
