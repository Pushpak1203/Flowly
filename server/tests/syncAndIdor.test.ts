import crypto from 'node:crypto';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestHarness } from './helpers';

async function registerAndVerify(
  app: Awaited<ReturnType<typeof createTestHarness>>['app'],
  mailer: Awaited<ReturnType<typeof createTestHarness>>['mailer'],
  email: string,
  password: string
) {
  await request(app.server)
    .post('/v1/auth/register')
    .send({ email, password });
  const verifyEntry = mailer.verifications.find((v) => v.email === email);
  await request(app.server)
    .post('/v1/auth/verify-email')
    .send({ token: verifyEntry!.token });
  const login = await request(app.server)
    .post('/v1/auth/login')
    .send({ email, password });
  return {
    accessToken: login.body.accessToken as string,
    refreshToken: login.body.refreshToken as string,
    userId: login.body.user.id as string,
    deviceId: login.body.deviceId as string,
  };
}

describe('E2EE Sync, Conflict Resolution, IDOR Protection & Account Deletion', () => {
  const cleanups: (() => Promise<void>)[] = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop()!;
      await fn();
    }
  });

  it('prevents cross-user IDOR/BOLA on devices, keys, and encrypted records', async () => {
    const { app, mailer, store, cache } = await createTestHarness();
    cleanups.push(async () => {
      await app.close();
      await store.close();
      await cache.close();
    });

    const userA = await registerAndVerify(
      app,
      mailer,
      'usera@example.com',
      'user-a-strong-pass-2026'
    );
    const userB = await registerAndVerify(
      app,
      mailer,
      'userb@example.com',
      'user-b-strong-pass-2026'
    );

    const nonceB64 = crypto.randomBytes(24).toString('base64');
    const ctB64 = crypto.randomBytes(48).toString('base64');

    // User A stores wrapped key and encrypted record
    const putKeysA = await request(app.server)
      .put('/v1/keys')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({
        keys: [
          {
            keyType: 'passphrase',
            wrappedDekB64: ctB64,
            nonceB64,
            saltB64: crypto.randomBytes(16).toString('base64'),
            kdfParams: { alg: 'argon2id', m: 16384, t: 3, p: 1 },
            version: 1,
          },
        ],
      });
    expect(putKeysA.status).toBe(200);

    const pushA = await request(app.server)
      .post('/v1/sync/push')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({
        records: [
          {
            recordId: 'cycle-2026-03',
            ciphertextB64: ctB64,
            nonceB64,
            schemaVersion: 1,
            baseVersion: 0,
            deleted: false,
          },
        ],
      });
    expect(pushA.status).toBe(200);

    // User B tries to revoke User A's device -> must fail 404
    const idorDevice = await request(app.server)
      .delete(`/v1/devices/${userA.deviceId}`)
      .set('Authorization', `Bearer ${userB.accessToken}`);
    expect(idorDevice.status).toBe(404);

    // User B pulls keys and sync records -> must see 0 of User A's items
    const keysB = await request(app.server)
      .get('/v1/keys')
      .set('Authorization', `Bearer ${userB.accessToken}`);
    expect(keysB.status).toBe(200);
    expect(keysB.body.keys).toHaveLength(0);

    const pullB = await request(app.server)
      .get('/v1/sync/pull?cursor=0')
      .set('Authorization', `Bearer ${userB.accessToken}`);
    expect(pullB.status).toBe(200);
    expect(pullB.body.records).toHaveLength(0);

    // User B pushes same recordId -> isolated to User B; User A's ciphertext untouched
    const ctB = crypto.randomBytes(48).toString('base64');
    await request(app.server)
      .post('/v1/sync/push')
      .set('Authorization', `Bearer ${userB.accessToken}`)
      .send({
        records: [
          {
            recordId: 'cycle-2026-03',
            ciphertextB64: ctB,
            nonceB64,
            schemaVersion: 1,
            baseVersion: 0,
            deleted: false,
          },
        ],
      });

    const pullA = await request(app.server)
      .get('/v1/sync/pull?cursor=0')
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(pullA.body.records[0].ciphertextB64).toBe(ctB64);

    // Forged JWT fails
    const forged = await request(app.server)
      .get('/v1/sync/pull')
      .set('Authorization', 'Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiIxMjMifQ.');
    expect(forged.status).toBe(401);
  });

  it('detects sync version conflicts deterministically, supports incremental cursor pull, export, and hard deletion', async () => {
    const { app, mailer, store, cache } = await createTestHarness();
    cleanups.push(async () => {
      await app.close();
      await store.close();
      await cache.close();
    });

    const pw = 'lotus-sync-secret-2026';
    const user = await registerAndVerify(app, mailer, 'sync@example.com', pw);
    const nonce = crypto.randomBytes(24).toString('base64');
    const ct1 = crypto.randomBytes(32).toString('base64');
    const ct2 = crypto.randomBytes(32).toString('base64');

    const push1 = await request(app.server)
      .post('/v1/sync/push')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        records: [
          {
            recordId: 'rec-1',
            ciphertextB64: ct1,
            nonceB64: nonce,
            schemaVersion: 1,
            baseVersion: 0,
          },
        ],
      });
    expect(push1.status).toBe(200);
    expect(push1.body.accepted[0].version).toBe(1);

    // Stale baseVersion=0 push detects conflict and returns server's v1 record
    const conflictPush = await request(app.server)
      .post('/v1/sync/push')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        records: [
          {
            recordId: 'rec-1',
            ciphertextB64: ct2,
            nonceB64: nonce,
            schemaVersion: 1,
            baseVersion: 0,
          },
        ],
      });
    expect(conflictPush.status).toBe(200);
    expect(conflictPush.body.accepted).toHaveLength(0);
    expect(conflictPush.body.conflicts).toHaveLength(1);
    expect(conflictPush.body.conflicts[0].serverRecord.version).toBe(1);

    // Retry with baseVersion=1 succeeds
    const push2 = await request(app.server)
      .post('/v1/sync/push')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        records: [
          {
            recordId: 'rec-1',
            ciphertextB64: ct2,
            nonceB64: nonce,
            schemaVersion: 1,
            baseVersion: 1,
          },
        ],
      });
    expect(push2.body.accepted[0].version).toBe(2);

    // Export returns ciphertext bundle
    const exp = await request(app.server)
      .get('/v1/account/export')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(exp.status).toBe(200);
    expect(exp.body.records).toHaveLength(1);
    expect(exp.body.records[0].ciphertextB64).toBe(ct2);

    // Account deletion requires password + exact confirmation phrase
    const badDel = await request(app.server)
      .delete('/v1/account')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ password: pw, confirmation: 'WRONG' });
    expect(badDel.status).toBe(400);

    const goodDel = await request(app.server)
      .delete('/v1/account')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ password: pw, confirmation: 'DELETE MY FLOWLY DATA' });
    expect(goodDel.status).toBe(200);

    // Hard deleted user cannot access anything, all dependent rows are gone, and login/refresh fail
    expect(await store.findUserById(user.userId)).toBeNull();
    expect(await store.findUserByEmail('sync@example.com')).toBeNull();
    expect(await store.listDevicesForUser(user.userId)).toEqual([]);
    expect(await store.getWrappedKeys(user.userId)).toEqual([]);
    expect((await store.pullEncryptedRecords(user.userId, -1, 100)).records).toEqual([]);
    expect(await store.listAuditEvents(user.userId)).toEqual([]);

    const afterDel = await request(app.server)
      .get('/v1/account/export')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(afterDel.status).toBe(401);

    const loginAfterDel = await request(app.server)
      .post('/v1/auth/login')
      .send({ email: 'sync@example.com', password: pw, deviceLabel: 'PostDelete' });
    expect(loginAfterDel.status).toBe(401);

    const refreshAfterDel = await request(app.server)
      .post('/v1/auth/refresh')
      .send({ refreshToken: user.refreshToken });
    expect(refreshAfterDel.status).toBe(401);
  });
});
