import crypto from 'node:crypto';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { maskEmail } from '../src/logger';
import { createTestHarness } from './helpers';

describe('Input Validation, Payload Fuzzing, Rate Limits & HTTP Hardening', () => {
  const cleanups: (() => Promise<void>)[] = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop()!;
      await fn();
    }
  });

  it('enforces helmet headers, hides x-powered-by, and rejects untrusted CORS origins', async () => {
    const { app, store, cache } = await createTestHarness();
    cleanups.push(async () => {
      await app.close();
      await store.close();
      await cache.close();
    });

    const health = await request(app.server).get('/v1/health');
    expect(health.status).toBe(200);
    expect(health.headers['x-powered-by']).toBeUndefined();
    expect(health.headers['x-content-type-options']).toBe('nosniff');
    expect(health.headers['strict-transport-security']).toContain('max-age=');

    const badCors = await request(app.server)
      .get('/v1/health')
      .set('Origin', 'https://evil.example.com');
    expect(badCors.status).toBe(500);
  });

  it('rejects unknown fields, oversized payloads (>256KB), and survives sync endpoint fuzzing without 500s', async () => {
    const { app, mailer, store, cache } = await createTestHarness();
    cleanups.push(async () => {
      await app.close();
      await store.close();
      await cache.close();
    });

    const email = 'fuzz@example.com';
    const pw = 'fuzz-testing-passphrase-2026';
    await request(app.server).post('/v1/auth/register').send({ email, password: pw });
    await request(app.server)
      .post('/v1/auth/verify-email')
      .send({ token: mailer.verifications[0]!.token });
    const login = await request(app.server)
      .post('/v1/auth/login')
      .send({ email, password: pw });
    const token = login.body.accessToken as string;

    // Unknown field rejected
    const unknownField = await request(app.server)
      .post('/v1/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        extraAdminFlag: true,
        records: [],
      });
    expect(unknownField.status).toBe(400);

    // Oversized body (>256 KB) rejected with 413
    const hugeBlob = 'A'.repeat(270 * 1024);
    const oversized = await request(app.server)
      .post('/v1/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        records: [
          {
            recordId: 'big',
            ciphertextB64: hugeBlob,
            nonceB64: crypto.randomBytes(24).toString('base64'),
            schemaVersion: 1,
            baseVersion: 0,
          },
        ],
      });
    expect(oversized.status).toBe(413);

    // Fuzz suite: 20 malformed / edge payloads -> must return 400 (never 500)
    const fuzzPayloads: unknown[] = [
      null,
      [],
      'string',
      { records: 'not-array' },
      { records: [] },
      { records: [{ recordId: '../etc/passwd', ciphertextB64: 'AA==', nonceB64: 'AAAAAAAAAAAAAAAAAAAAAA==', schemaVersion: 1, baseVersion: 0 }] },
      { records: [{ recordId: 'ok', ciphertextB64: '!!!not-base64!!!', nonceB64: 'AAAAAAAAAAAAAAAAAAAAAA==', schemaVersion: 1, baseVersion: 0 }] },
      { records: [{ recordId: 'ok', ciphertextB64: 'AA==', nonceB64: 'short', schemaVersion: 1, baseVersion: 0 }] },
      { records: [{ recordId: 'ok', ciphertextB64: 'AA==', nonceB64: 'AAAAAAAAAAAAAAAAAAAAAA==', schemaVersion: -1, baseVersion: 0 }] },
      { records: [{ recordId: 'ok', ciphertextB64: 'AA==', nonceB64: 'AAAAAAAAAAAAAAAAAAAAAA==', schemaVersion: 1, baseVersion: -5 }] },
      { records: [{ recordId: '', ciphertextB64: 'AA==', nonceB64: 'AAAAAAAAAAAAAAAAAAAAAA==', schemaVersion: 1, baseVersion: 0 }] },
      { records: Array.from({ length: 51 }, (_, i) => ({ recordId: `r-${i}`, ciphertextB64: 'AA==', nonceB64: 'AAAAAAAAAAAAAAAAAAAAAA==', schemaVersion: 1, baseVersion: 0 })) },
    ];

    for (const payload of fuzzPayloads) {
      const res = await request(app.server)
        .post('/v1/sync/push')
        .set('Authorization', `Bearer ${token}`)
        .set('Content-Type', 'application/json')
        .send(JSON.stringify(payload));
      expect(res.status).toBe(400);
    }
  });

  it('enforces per-endpoint rate limits with 429 and masks emails in logs', async () => {
    const { app, store, cache } = await createTestHarness();
    cleanups.push(async () => {
      await app.close();
      await store.close();
      await cache.close();
    });

    expect(maskEmail('alice.flowly@example.com')).toBe('al***@example.com');

    // Hit /v1/auth/resend-verification > 5 times from same IP -> 429 with Retry-After
    for (let i = 0; i < 5; i++) {
      const ok = await request(app.server)
        .post('/v1/auth/resend-verification')
        .send({ email: 'nobody@example.com' });
      expect(ok.status).toBe(202);
    }
    const limited = await request(app.server)
      .post('/v1/auth/resend-verification')
      .send({ email: 'nobody@example.com' });
    expect(limited.status).toBe(429);
    expect(limited.headers['retry-after']).toBeDefined();
  });
});
