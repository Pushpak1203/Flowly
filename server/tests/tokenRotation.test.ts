import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestHarness } from './helpers';

describe('Refresh Token Rotation, Reuse Detection & Device Revocation', () => {
  const cleanups: (() => Promise<void>)[] = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop()!;
      await fn();
    }
  });

  it('rotates refresh tokens and revokes entire family on token reuse', async () => {
    const { app, store, cache } = await createTestHarness();
    cleanups.push(async () => {
      await app.close();
      await store.close();
      await cache.close();
    });

    const email = 'rotate@example.com';
    const pw = 'peach-blossom-cycle-2026';
    await request(app.server).post('/v1/auth/register').send({ email, password: pw });

    const login = await request(app.server)
      .post('/v1/auth/login')
      .send({ email, password: pw, deviceLabel: 'Pixel 8' });
    expect(login.status).toBe(200);

    const rt1 = login.body.refreshToken as string;
    const rotate1 = await request(app.server)
      .post('/v1/auth/refresh')
      .send({ refreshToken: rt1 });
    expect(rotate1.status).toBe(200);
    const rt2 = rotate1.body.refreshToken as string;
    expect(rt2).not.toBe(rt1);

    // Replay stale rt1 -> triggers reuse detection and revokes rt2 as well!
    const replay = await request(app.server)
      .post('/v1/auth/refresh')
      .send({ refreshToken: rt1 });
    expect(replay.status).toBe(401);
    expect(replay.body.code).toBe('TOKEN_REUSE_DETECTED');

    // Legitimate rt2 is now revoked too
    const afterRevoke = await request(app.server)
      .post('/v1/auth/refresh')
      .send({ refreshToken: rt2 });
    expect(afterRevoke.status).toBe(401);

    // Audit log recorded TOKEN_REUSE_DETECTED
    const user = await store.findUserByEmail(email);
    const events = await store.listAuditEvents(user!.id);
    expect(events.some((e) => e.eventType === 'TOKEN_REUSE_DETECTED')).toBe(true);
  });

  it('lists devices, revokes a specific device, and supports logout-all', async () => {
    const { app, store, cache } = await createTestHarness();
    cleanups.push(async () => {
      await app.close();
      await store.close();
      await cache.close();
    });

    const email = 'devices@example.com';
    const pw = 'warm-cinnamon-oats-2026';
    await request(app.server).post('/v1/auth/register').send({ email, password: pw });

    const d1 = await request(app.server)
      .post('/v1/auth/login')
      .send({ email, password: pw, deviceLabel: 'Phone A' });
    const d2 = await request(app.server)
      .post('/v1/auth/login')
      .send({ email, password: pw, deviceLabel: 'Phone B' });

    const listRes = await request(app.server)
      .get('/v1/devices')
      .set('Authorization', `Bearer ${d1.body.accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.devices).toHaveLength(2);

    // Revoke Phone B from Phone A
    const delRes = await request(app.server)
      .delete(`/v1/devices/${d2.body.deviceId}`)
      .set('Authorization', `Bearer ${d1.body.accessToken}`);
    expect(delRes.status).toBe(200);

    // Phone B token is immediately rejected
    const d2Check = await request(app.server)
      .get('/v1/devices')
      .set('Authorization', `Bearer ${d2.body.accessToken}`);
    expect(d2Check.status).toBe(401);

    // Logout everywhere from Phone A
    const logoutAll = await request(app.server)
      .post('/v1/auth/logout-all')
      .set('Authorization', `Bearer ${d1.body.accessToken}`);
    expect(logoutAll.status).toBe(200);

    const d1Check = await request(app.server)
      .get('/v1/devices')
      .set('Authorization', `Bearer ${d1.body.accessToken}`);
    expect(d1Check.status).toBe(401);
  });
});
