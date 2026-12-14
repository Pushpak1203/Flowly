import request from 'supertest';
import { TOTP, Secret } from 'otpauth';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestHarness } from './helpers';

describe('Authentication, Verification, Lockout & 2FA', () => {
  const cleanups: (() => Promise<void>)[] = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop()!;
      await fn();
    }
  });

  it('rejects short and breached passwords, prevents email enumeration, and gates sync on email verification', async () => {
    const { app, mailer, store, cache } = await createTestHarness();
    cleanups.push(async () => {
      await app.close();
      await store.close();
      await cache.close();
    });

    // Short password rejected
    const shortRes = await request(app.server)
      .post('/v1/auth/register')
      .send({ email: 'alice@example.com', password: 'short' });
    expect(shortRes.status).toBe(400);

    // Breached password rejected
    const breachedRes = await request(app.server)
      .post('/v1/auth/register')
      .send({ email: 'alice@example.com', password: 'password12345' });
    expect(breachedRes.status).toBe(400);

    // Valid registration returns 202
    const goodPw = 'botanical-rose-pass-9876';
    const reg1 = await request(app.server)
      .post('/v1/auth/register')
      .send({ email: 'alice@example.com', password: goodPw });
    expect(reg1.status).toBe(202);
    expect(mailer.verifications).toHaveLength(1);

    // Duplicate registration returns identical 202 (no enumeration)
    const reg2 = await request(app.server)
      .post('/v1/auth/register')
      .send({ email: 'alice@example.com', password: goodPw });
    expect(reg2.status).toBe(202);
    expect(reg2.body).toEqual(reg1.body);

    // Login before verification succeeds for auth, but sync is blocked with 403
    const loginBefore = await request(app.server)
      .post('/v1/auth/login')
      .send({ email: 'alice@example.com', password: goodPw });
    expect(loginBefore.status).toBe(200);
    expect(loginBefore.body.user.emailVerified).toBe(false);

    const syncBlocked = await request(app.server)
      .get('/v1/sync/pull')
      .set('Authorization', `Bearer ${loginBefore.body.accessToken}`);
    expect(syncBlocked.status).toBe(403);
    expect(syncBlocked.body.code).toBe('EMAIL_NOT_VERIFIED');

    // Verify email with single-use token
    const token = mailer.verifications[0]!.token;
    const verify1 = await request(app.server)
      .post('/v1/auth/verify-email')
      .send({ token });
    expect(verify1.status).toBe(200);

    // Reusing verification token fails
    const verify2 = await request(app.server)
      .post('/v1/auth/verify-email')
      .send({ token });
    expect(verify2.status).toBe(400);

    // Sync now allowed
    const syncAllowed = await request(app.server)
      .get('/v1/sync/pull')
      .set('Authorization', `Bearer ${loginBefore.body.accessToken}`);
    expect(syncAllowed.status).toBe(200);
  });

  it('uses generic errors and applies exponential account lockout after 5 failed logins', async () => {
    const { app, store, cache } = await createTestHarness();
    cleanups.push(async () => {
      await app.close();
      await store.close();
      await cache.close();
    });

    const email = 'lockout@example.com';
    const goodPw = 'sage-petal-secret-2026';
    await request(app.server)
      .post('/v1/auth/register')
      .send({ email, password: goodPw });

    const unknownLogin = await request(app.server)
      .post('/v1/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrong-password-123' });
    expect(unknownLogin.status).toBe(401);

    for (let i = 0; i < 5; i++) {
      const bad = await request(app.server)
        .post('/v1/auth/login')
        .send({ email, password: 'wrong-password-123' });
      expect(bad.status).toBe(401);
      expect(bad.body.error).toBe(unknownLogin.body.error);
    }

    // 6th attempt is locked out even with the right password
    const locked = await request(app.server)
      .post('/v1/auth/login')
      .send({ email, password: goodPw });
    expect(locked.status).toBe(429);
    expect(locked.body.code).toBe('ACCOUNT_LOCKED');
  });

  it('supports TOTP 2FA setup/verify/login challenge and revokes all sessions on password reset', async () => {
    const { app, mailer, store, cache } = await createTestHarness();
    cleanups.push(async () => {
      await app.close();
      await store.close();
      await cache.close();
    });

    const email = 'mfa@example.com';
    const pw1 = 'coral-morning-sun-2026';
    const pw2 = 'golden-lotus-evening-2026';

    await request(app.server)
      .post('/v1/auth/register')
      .send({ email, password: pw1 });

    const login1 = await request(app.server)
      .post('/v1/auth/login')
      .send({ email, password: pw1 });
    const accessToken = login1.body.accessToken as string;

    const setup = await request(app.server)
      .post('/v1/auth/2fa/setup')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(setup.status).toBe(200);
    const secretBase32 = setup.body.secretBase32 as string;

    const totp = new TOTP({
      issuer: 'Flowly',
      label: email,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: Secret.fromBase32(secretBase32),
    });

    const verify2fa = await request(app.server)
      .post('/v1/auth/2fa/verify')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ totpCode: totp.generate() });
    expect(verify2fa.status).toBe(200);

    // Login without TOTP returns mfaRequired challenge with no tokens
    const challenge = await request(app.server)
      .post('/v1/auth/login')
      .send({ email, password: pw1 });
    expect(challenge.status).toBe(200);
    expect(challenge.body).toEqual({ mfaRequired: true });

    // Login with valid TOTP succeeds
    const loginMfa = await request(app.server)
      .post('/v1/auth/login')
      .send({ email, password: pw1, totpCode: totp.generate() });
    expect(loginMfa.status).toBe(200);
    expect(loginMfa.body.mfaRequired).toBe(false);

    // Password reset invalidates all existing sessions
    const resetReq = await request(app.server)
      .post('/v1/auth/password/reset-request')
      .send({ email });
    expect(resetReq.status).toBe(202);
    const resetToken = mailer.resets[0]!.token;

    const resetConfirm = await request(app.server)
      .post('/v1/auth/password/reset-confirm')
      .send({ token: resetToken, newPassword: pw2 });
    expect(resetConfirm.status).toBe(200);

    // Prior access token and refresh token are both invalidated
    const oldDeviceCheck = await request(app.server)
      .get('/v1/devices')
      .set('Authorization', `Bearer ${loginMfa.body.accessToken}`);
    expect(oldDeviceCheck.status).toBe(401);

    const oldRefreshCheck = await request(app.server)
      .post('/v1/auth/refresh')
      .send({ refreshToken: loginMfa.body.refreshToken });
    expect(oldRefreshCheck.status).toBe(401);
  });
});
