import {
  FlowlySyncClient,
  MemorySecureStoreAdapter,
} from '../src';
import { bytesToBase64, generateDek } from '../../client-crypto/src';

describe('FlowlySyncClient', () => {
  it('uses single-flight token refresh so concurrent 401 calls trigger only one refresh request', async () => {
    const store = new MemorySecureStoreAdapter();
    await store.setItem('flowly_sec_access_token', 'expired-access');
    await store.setItem('flowly_sec_refresh_token', 'valid-refresh-1');
    await store.setItem('flowly_sec_user_id', 'user-123');
    await store.setItem('flowly_sec_device_id', 'dev-1');
    await store.setItem('flowly_sec_email_verified', 'true');
    await store.setItem('flowly_sec_dek_b64', bytesToBase64(generateDek()));

    let refreshCount = 0;
    let currentToken = 'expired-access';

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith('/v1/auth/refresh')) {
        refreshCount += 1;
        await new Promise((r) => setTimeout(r, 25));
        currentToken = 'fresh-access-2';
        return new Response(
          JSON.stringify({
            accessToken: 'fresh-access-2',
            refreshToken: 'valid-refresh-2',
            expiresInSeconds: 900,
          }),
          { status: 200 }
        );
      }

      const authHeader = new Headers(init?.headers).get('authorization');
      if (authHeader !== `Bearer ${currentToken}` || currentToken === 'expired-access') {
        return new Response(JSON.stringify({ error: 'Expired' }), { status: 401 });
      }
      return new Response(JSON.stringify({ devices: [] }), { status: 200 });
    };

    const client = new FlowlySyncClient({
      baseUrl: 'https://api.flowly.example',
      secureStore: store,
      fetchImpl: mockFetch,
    });
    await client.initialize();

    const results = await Promise.all([
      client.listDevices(),
      client.listDevices(),
      client.listDevices(),
      client.listDevices(),
      client.listDevices(),
    ]);

    expect(refreshCount).toBe(1);
    expect(results).toHaveLength(5);
  });

  it('queues mutations offline encrypted at rest and flushes cleanly when network recovers', async () => {
    const store = new MemorySecureStoreAdapter();
    const userId = '6d69d18e-45c5-4e3c-9fb3-8e4c9f710001';
    await store.setItem('flowly_sec_access_token', 'token-ok');
    await store.setItem('flowly_sec_refresh_token', 'rt-ok');
    await store.setItem('flowly_sec_user_id', userId);
    await store.setItem('flowly_sec_device_id', 'dev-1');
    await store.setItem('flowly_sec_email_verified', 'true');
    await store.setItem('flowly_sec_dek_b64', bytesToBase64(generateDek()));

    let online = false;
    let pushedCiphertext: string | null = null;

    const mockFetch: typeof fetch = async (input, init) => {
      if (!online) {
        throw new Error('Network unreachable');
      }
      const url = String(input);
      if (url.endsWith('/v1/sync/push')) {
        const parsed = JSON.parse(String(init?.body)) as {
          records: { recordId: string; ciphertextB64: string }[];
        };
        pushedCiphertext = parsed.records[0]!.ciphertextB64;
        return new Response(
          JSON.stringify({
            accepted: [
              {
                recordId: parsed.records[0]!.recordId,
                version: 1,
                serverSeq: 1,
                updatedAt: new Date().toISOString(),
              },
            ],
            conflicts: [],
            latestCursor: 1,
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({ records: [], nextCursor: 1, hasMore: false }),
        { status: 200 }
      );
    };

    const client = new FlowlySyncClient({
      baseUrl: 'https://api.flowly.example',
      secureStore: store,
      fetchImpl: mockFetch,
    });
    await client.initialize();

    await client.enqueueAndSync({
      recordId: 'log-2026-12-14',
      plaintext: { flow: 'Medium', notes: 'Very private cycle note' },
    });

    expect(client.getStatus().state).toBe('offline_queued');
    expect(client.getStatus().pendingCount).toBe(1);

    // Local encrypted cache & offline queue must NOT contain plaintext health strings
    const rawCache = await store.getItem('flowly_sec_cache_enc');
    const rawQueue = await store.getItem('flowly_sec_queue_enc');
    expect(rawCache).toBeTruthy();
    expect(rawQueue).toBeTruthy();
    expect(rawCache).not.toContain('Very private cycle note');
    expect(rawQueue).not.toContain('Very private cycle note');

    // Network comes back online -> flush succeeds
    online = true;
    const flushRes = await client.flushSync();
    expect(flushRes.synced).toBe(true);
    expect(client.getStatus().state).toBe('synced');
    expect(client.getStatus().pendingCount).toBe(0);
    expect(pushedCiphertext).toBeTruthy();
  });
});
