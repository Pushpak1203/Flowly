import { FastifyInstance } from 'fastify';
import { TOTP, Secret } from 'otpauth';
import { AppConfig } from '../config';
import { FlowlyStore } from '../db/repository';
import { createAuthGuard } from '../http/authMiddleware';
import {
  enforceMinimumDuration,
  enforceRateLimit,
  hashIp,
  parseStrict,
  sendValidated,
} from '../http/validation';
import { maskEmail } from '../logger';
import {
  changePasswordRequestSchema,
  loginRequestSchema,
  loginResponseSchema,
  messageResponseSchema,
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  refreshRequestSchema,
  refreshResponseSchema,
  registerRequestSchema,
  resendVerificationRequestSchema,
  totpCodeRequestSchema,
  totpDisableRequestSchema,
  totpSetupResponseSchema,
  verifyEmailRequestSchema,
} from '../schemas/v1';
import { emitSecurityAlert } from '../security/alerts';
import { isBreachedPassword } from '../security/breachedPasswords';
import { SecurityCache } from '../security/cache';
import {
  decryptTotpSecret,
  encryptTotpSecret,
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from '../security/crypto';
import { Mailer } from '../security/mailer';
import { signAccessToken } from '../security/tokens';

export interface AuthRoutesDeps {
  config: AppConfig;
  store: FlowlyStore;
  cache: SecurityCache;
  mailer: Mailer;
}

// Precomputed dummy Argon2id hash shape check fallback so unknown emails still pay verification cost
const DUMMY_PASSWORD_SEED = 'flowly-dummy-timing-guard-secret-key';

export async function registerAuthRoutes(
  app: FastifyInstance,
  deps: AuthRoutesDeps
): Promise<void> {
  const { config, store, cache, mailer } = deps;
  const authGuard = createAuthGuard({ config, store, cache });
  const dummyHash = await hashPassword(DUMMY_PASSWORD_SEED, config);

  app.post('/v1/auth/register', async (request, reply) => {
    const started = Date.now();
    const ipHash = hashIp(request.ip, config);
    const allowed = await enforceRateLimit({
      cache,
      key: `register:ip:${ipHash}`,
      limit: 10,
      windowSeconds: 900,
      reply,
      requestId: request.id,
    });
    if (!allowed) return;

    const body = parseStrict(registerRequestSchema, request.body, reply, request);
    if (!body) return;

    const breached = await isBreachedPassword(body.password, config.HIBP_ENABLED);
    if (breached) {
      await enforceMinimumDuration(started, config.UNIFORM_AUTH_DELAY_MS);
      return reply.status(400).send({
        error: 'Please choose a stronger password not found in known breaches.',
        code: 'WEAK_PASSWORD',
        requestId: request.id,
      });
    }

    const existing = await store.findUserByEmail(body.email);
    if (!existing) {
      const passwordHash = await hashPassword(body.password, config);
      const user = await store.createUser({
        email: body.email,
        passwordHash,
        consentVersion: body.consentVersion ?? 'dpdp-v1',
      });
      const rawVerifyToken = generateOpaqueToken(32);
      await store.createEmailToken({
        userId: user.id,
        purpose: 'verify_email',
        tokenHash: sha256Hex(rawVerifyToken),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      });
      await mailer.sendVerificationEmail(user.email, rawVerifyToken);
      await store.appendAuditEvent({
        userId: user.id,
        eventType: 'ACCOUNT_REGISTERED',
        ipHash,
        metadata: { emailMasked: maskEmail(user.email) },
      });
    } else {
      // Equalize work for existing emails to prevent timing-based enumeration
      await hashPassword(body.password, config);
    }

    await enforceMinimumDuration(started, config.UNIFORM_AUTH_DELAY_MS);
    return sendValidated(reply, 202, messageResponseSchema, {
      message:
        'If this email can be registered, a verification link has been sent.',
    });
  });

  app.post('/v1/auth/verify-email', async (request, reply) => {
    const ipHash = hashIp(request.ip, config);
    const allowed = await enforceRateLimit({
      cache,
      key: `verify:ip:${ipHash}`,
      limit: 15,
      windowSeconds: 900,
      reply,
      requestId: request.id,
    });
    if (!allowed) return;

    const body = parseStrict(verifyEmailRequestSchema, request.body, reply, request);
    if (!body) return;

    const consumed = await store.consumeEmailToken(
      sha256Hex(body.token),
      'verify_email'
    );
    if (!consumed) {
      return reply.status(400).send({
        error: 'Verification link is invalid or has expired.',
        code: 'INVALID_TOKEN',
        requestId: request.id,
      });
    }

    await store.markEmailVerified(consumed.userId);
    await store.appendAuditEvent({
      userId: consumed.userId,
      eventType: 'EMAIL_VERIFIED',
      ipHash,
    });

    return sendValidated(reply, 200, messageResponseSchema, {
      message: 'Email verified. Sync is now enabled.',
    });
  });

  app.post('/v1/auth/resend-verification', async (request, reply) => {
    const started = Date.now();
    const ipHash = hashIp(request.ip, config);
    const allowed = await enforceRateLimit({
      cache,
      key: `resend:ip:${ipHash}`,
      limit: 5,
      windowSeconds: 900,
      reply,
      requestId: request.id,
    });
    if (!allowed) return;

    const body = parseStrict(
      resendVerificationRequestSchema,
      request.body,
      reply,
      request
    );
    if (!body) return;

    const user = await store.findUserByEmail(body.email);
    if (user && !user.emailVerifiedAt) {
      const rawVerifyToken = generateOpaqueToken(32);
      await store.createEmailToken({
        userId: user.id,
        purpose: 'verify_email',
        tokenHash: sha256Hex(rawVerifyToken),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      });
      await mailer.sendVerificationEmail(user.email, rawVerifyToken);
    }

    await enforceMinimumDuration(started, config.UNIFORM_AUTH_DELAY_MS);
    return sendValidated(reply, 202, messageResponseSchema, {
      message:
        'If this email exists and is unverified, a fresh verification link has been sent.',
    });
  });

  app.post('/v1/auth/login', async (request, reply) => {
    const started = Date.now();
    const ipHash = hashIp(request.ip, config);

    const ipAllowed = await enforceRateLimit({
      cache,
      key: `login:ip:${ipHash}`,
      limit: 20,
      windowSeconds: 900,
      reply,
      requestId: request.id,
    });
    if (!ipAllowed) return;

    const body = parseStrict(loginRequestSchema, request.body, reply, request);
    if (!body) return;

    const acctKey = `login:acct:${sha256Hex(body.email)}`;
    const acctAllowed = await enforceRateLimit({
      cache,
      key: acctKey,
      limit: 10,
      windowSeconds: 900,
      reply,
      requestId: request.id,
    });
    if (!acctAllowed) return;

    const user = await store.findUserByEmail(body.email);

    if (user && user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      await verifyPassword(dummyHash, body.password);
      await enforceMinimumDuration(started, config.UNIFORM_AUTH_DELAY_MS);
      return reply.status(429).send({
        error: 'Too many failed attempts. Please wait before trying again.',
        code: 'ACCOUNT_LOCKED',
        requestId: request.id,
      });
    }

    const validPassword = user
      ? await verifyPassword(user.passwordHash, body.password)
      : await verifyPassword(dummyHash, body.password);

    if (!user || !validPassword) {
      if (user) {
        const nextAttempts = user.failedLoginAttempts + 1;
        // Exponential backoff lockout after 5 failed attempts (30s, 60s, 120s, ...)
        let lockedUntil: Date | null = null;
        if (nextAttempts >= 5) {
          const backoffSeconds = Math.min(3600, 30 * Math.pow(2, nextAttempts - 5));
          lockedUntil = new Date(Date.now() + backoffSeconds * 1000);
          await emitSecurityAlert(
            {
              type: 'BRUTE_FORCE_LOCKOUT',
              userId: user.id,
              ipHash,
              detail: `Account temporarily locked after ${nextAttempts} failed attempts`,
            },
            request.log,
            config
          );
        }
        await store.recordFailedLogin(user.id, nextAttempts, lockedUntil);
        await store.appendAuditEvent({
          userId: user.id,
          eventType: 'LOGIN_FAILURE',
          ipHash,
        });
      } else {
        await store.appendAuditEvent({
          userId: null,
          eventType: 'LOGIN_FAILURE_UNKNOWN',
          ipHash,
        });
      }

      await enforceMinimumDuration(started, config.UNIFORM_AUTH_DELAY_MS);
      return reply.status(401).send({
        error: 'Invalid credentials.',
        code: 'INVALID_CREDENTIALS',
        requestId: request.id,
      });
    }

    if (user.totpEnabled && user.totpSecretEnc) {
      if (!body.totpCode) {
        await enforceMinimumDuration(started, config.UNIFORM_AUTH_DELAY_MS);
        return sendValidated(reply, 200, loginResponseSchema, {
          mfaRequired: true,
        });
      }
      const secretBase32 = decryptTotpSecret(
        user.totpSecretEnc,
        config.TOTP_ENCRYPTION_KEY
      );
      const totp = new TOTP({
        issuer: 'Flowly',
        label: user.email,
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
        secret: Secret.fromBase32(secretBase32),
      });
      const delta = totp.validate({ token: body.totpCode, window: 1 });
      if (delta === null) {
        await store.appendAuditEvent({
          userId: user.id,
          eventType: 'LOGIN_TOTP_FAILURE',
          ipHash,
        });
        await enforceMinimumDuration(started, config.UNIFORM_AUTH_DELAY_MS);
        return reply.status(401).send({
          error: 'Invalid credentials.',
          code: 'INVALID_CREDENTIALS',
          requestId: request.id,
        });
      }
    }

    await store.clearFailedLogins(user.id);

    const rawRefresh = generateOpaqueToken(32);
    const refreshExpires = new Date(
      Date.now() + config.REFRESH_TOKEN_TTL_DAYS * 86400 * 1000
    );
    const { device } = await store.createDeviceAndRefreshFamily({
      userId: user.id,
      deviceLabel: body.deviceLabel ?? 'Mobile device',
      refreshTokenHash: sha256Hex(rawRefresh),
      expiresAt: refreshExpires,
    });

    const signed = await signAccessToken(user.id, device.id, config);

    await store.appendAuditEvent({
      userId: user.id,
      deviceId: device.id,
      eventType: 'LOGIN_SUCCESS',
      ipHash,
    });

    await enforceMinimumDuration(started, config.UNIFORM_AUTH_DELAY_MS);
    return sendValidated(reply, 200, loginResponseSchema, {
      mfaRequired: false,
      accessToken: signed.token,
      refreshToken: rawRefresh,
      expiresInSeconds: signed.expiresInSeconds,
      user: {
        id: user.id,
        emailVerified: user.emailVerifiedAt !== null,
        totpEnabled: user.totpEnabled,
      },
      deviceId: device.id,
    });
  });

  app.post('/v1/auth/refresh', async (request, reply) => {
    const ipHash = hashIp(request.ip, config);
    const allowed = await enforceRateLimit({
      cache,
      key: `refresh:ip:${ipHash}`,
      limit: 60,
      windowSeconds: 900,
      reply,
      requestId: request.id,
    });
    if (!allowed) return;

    const body = parseStrict(refreshRequestSchema, request.body, reply, request);
    if (!body) return;

    const presentedHash = sha256Hex(body.refreshToken);
    const match = await store.findRefreshFamilyByTokenHash(presentedHash);
    if (!match) {
      return reply.status(401).send({
        error: 'Invalid refresh token.',
        code: 'INVALID_REFRESH',
        requestId: request.id,
      });
    }

    const { family, matchedPrevious } = match;

    // Refresh token reuse detection -> revoke ENTIRE family & device immediately
    if (matchedPrevious) {
      await store.revokeRefreshFamily(family.id, family.userId);
      await store.revokeDevice(family.userId, family.deviceId);
      await store.appendAuditEvent({
        userId: family.userId,
        deviceId: family.deviceId,
        eventType: 'TOKEN_REUSE_DETECTED',
        ipHash,
      });
      await emitSecurityAlert(
        {
          type: 'TOKEN_REUSE_DETECTED',
          userId: family.userId,
          ipHash,
          detail: 'Previously rotated refresh token was replayed; family revoked.',
        },
        request.log,
        config
      );
      return reply.status(401).send({
        error: 'Session revoked due to token reuse detection.',
        code: 'TOKEN_REUSE_DETECTED',
        requestId: request.id,
      });
    }

    if (
      family.familyRevokedAt !== null ||
      family.expiresAt.getTime() <= Date.now()
    ) {
      return reply.status(401).send({
        error: 'Refresh session expired or revoked.',
        code: 'SESSION_REVOKED',
        requestId: request.id,
      });
    }

    const device = await store.findDeviceForUser(family.userId, family.deviceId);
    if (!device || device.revokedAt !== null) {
      return reply.status(401).send({
        error: 'Device session revoked.',
        code: 'DEVICE_REVOKED',
        requestId: request.id,
      });
    }

    const nextRefresh = generateOpaqueToken(32);
    const nextExpires = new Date(
      Date.now() + config.REFRESH_TOKEN_TTL_DAYS * 86400 * 1000
    );
    await store.rotateRefreshToken(
      family.id,
      family.userId,
      sha256Hex(nextRefresh),
      nextExpires
    );
    await store.touchDevice(family.userId, family.deviceId);

    const signed = await signAccessToken(family.userId, family.deviceId, config);

    return sendValidated(reply, 200, refreshResponseSchema, {
      accessToken: signed.token,
      refreshToken: nextRefresh,
      expiresInSeconds: signed.expiresInSeconds,
    });
  });

  app.post(
    '/v1/auth/logout',
    { preHandler: authGuard },
    async (request, reply) => {
      const auth = request.auth!;
      const ttl = Math.max(1, auth.exp - Math.floor(Date.now() / 1000));
      await cache.denyJwt(auth.jti, ttl);
      await store.revokeDevice(auth.userId, auth.deviceId);
      await store.appendAuditEvent({
        userId: auth.userId,
        deviceId: auth.deviceId,
        eventType: 'LOGOUT',
        ipHash: hashIp(request.ip, config),
      });
      return sendValidated(reply, 200, messageResponseSchema, {
        message: 'Logged out of current device.',
      });
    }
  );

  app.post(
    '/v1/auth/logout-all',
    { preHandler: authGuard },
    async (request, reply) => {
      const auth = request.auth!;
      const nowEpoch = Math.floor(Date.now() / 1000);
      await cache.setUserRevokedBefore(
        auth.userId,
        nowEpoch,
        config.ACCESS_TOKEN_TTL_SECONDS + 60
      );
      await store.revokeAllDevicesAndFamilies(auth.userId);
      await store.appendAuditEvent({
        userId: auth.userId,
        deviceId: auth.deviceId,
        eventType: 'LOGOUT_ALL',
        ipHash: hashIp(request.ip, config),
      });
      return sendValidated(reply, 200, messageResponseSchema, {
        message: 'All devices logged out.',
      });
    }
  );

  app.post(
    '/v1/auth/password/change',
    { preHandler: authGuard },
    async (request, reply) => {
      const auth = request.auth!;
      const body = parseStrict(
        changePasswordRequestSchema,
        request.body,
        reply,
        request
      );
      if (!body) return;

      const user = await store.findUserById(auth.userId);
      if (!user) {
        return reply.status(401).send({ error: 'Unauthorized', requestId: request.id });
      }
      const valid = await verifyPassword(user.passwordHash, body.currentPassword);
      if (!valid) {
        return reply.status(401).send({
          error: 'Current password is incorrect.',
          code: 'INVALID_CREDENTIALS',
          requestId: request.id,
        });
      }

      if (await isBreachedPassword(body.newPassword, config.HIBP_ENABLED)) {
        return reply.status(400).send({
          error: 'Please choose a stronger password not found in known breaches.',
          code: 'WEAK_PASSWORD',
          requestId: request.id,
        });
      }

      const nextHash = await hashPassword(body.newPassword, config);
      await store.updatePasswordHash(auth.userId, nextHash);
      await store.revokeAllDevicesAndFamilies(auth.userId);
      await cache.setUserRevokedBefore(
        auth.userId,
        Math.floor(Date.now() / 1000),
        config.ACCESS_TOKEN_TTL_SECONDS + 60
      );
      await store.appendAuditEvent({
        userId: auth.userId,
        deviceId: auth.deviceId,
        eventType: 'PASSWORD_CHANGED',
        ipHash: hashIp(request.ip, config),
      });

      return sendValidated(reply, 200, messageResponseSchema, {
        message: 'Password updated. Please sign in again on your devices.',
      });
    }
  );

  app.post('/v1/auth/password/reset-request', async (request, reply) => {
    const started = Date.now();
    const ipHash = hashIp(request.ip, config);
    const allowed = await enforceRateLimit({
      cache,
      key: `pwreset:ip:${ipHash}`,
      limit: 5,
      windowSeconds: 900,
      reply,
      requestId: request.id,
    });
    if (!allowed) return;

    const body = parseStrict(
      passwordResetRequestSchema,
      request.body,
      reply,
      request
    );
    if (!body) return;

    const user = await store.findUserByEmail(body.email);
    if (user) {
      const rawToken = generateOpaqueToken(32);
      await store.createEmailToken({
        userId: user.id,
        purpose: 'password_reset',
        tokenHash: sha256Hex(rawToken),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      });
      await mailer.sendPasswordResetEmail(user.email, rawToken);
      await store.appendAuditEvent({
        userId: user.id,
        eventType: 'PASSWORD_RESET_REQUESTED',
        ipHash,
      });
    }

    await enforceMinimumDuration(started, config.UNIFORM_AUTH_DELAY_MS);
    return sendValidated(reply, 202, messageResponseSchema, {
      message:
        'If an account exists for this email, password reset instructions have been sent.',
    });
  });

  app.post('/v1/auth/password/reset-confirm', async (request, reply) => {
    const ipHash = hashIp(request.ip, config);
    const allowed = await enforceRateLimit({
      cache,
      key: `pwresetconfirm:ip:${ipHash}`,
      limit: 10,
      windowSeconds: 900,
      reply,
      requestId: request.id,
    });
    if (!allowed) return;

    const body = parseStrict(
      passwordResetConfirmSchema,
      request.body,
      reply,
      request
    );
    if (!body) return;

    if (await isBreachedPassword(body.newPassword, config.HIBP_ENABLED)) {
      return reply.status(400).send({
        error: 'Please choose a stronger password not found in known breaches.',
        code: 'WEAK_PASSWORD',
        requestId: request.id,
      });
    }

    const consumed = await store.consumeEmailToken(
      sha256Hex(body.token),
      'password_reset'
    );
    if (!consumed) {
      return reply.status(400).send({
        error: 'Reset token is invalid or has expired.',
        code: 'INVALID_TOKEN',
        requestId: request.id,
      });
    }

    const nextHash = await hashPassword(body.newPassword, config);
    await store.updatePasswordHash(consumed.userId, nextHash);
    await store.revokeAllDevicesAndFamilies(consumed.userId);
    await cache.setUserRevokedBefore(
      consumed.userId,
      Math.floor(Date.now() / 1000),
      config.ACCESS_TOKEN_TTL_SECONDS + 60
    );
    await store.appendAuditEvent({
      userId: consumed.userId,
      eventType: 'PASSWORD_RESET_COMPLETED',
      ipHash,
    });

    return sendValidated(reply, 200, messageResponseSchema, {
      message: 'Password reset complete. All active sessions have been revoked.',
    });
  });

  app.post(
    '/v1/auth/2fa/setup',
    { preHandler: authGuard },
    async (request, reply) => {
      const auth = request.auth!;
      const user = await store.findUserById(auth.userId);
      if (!user) {
        return reply.status(401).send({ error: 'Unauthorized', requestId: request.id });
      }
      const secret = new Secret({ size: 20 });
      const totp = new TOTP({
        issuer: 'Flowly',
        label: user.email,
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
        secret,
      });
      const encrypted = encryptTotpSecret(
        secret.base32,
        config.TOTP_ENCRYPTION_KEY
      );
      await store.setTotpSecret(user.id, encrypted, false);

      return sendValidated(reply, 200, totpSetupResponseSchema, {
        otpauthUri: totp.toString(),
        secretBase32: secret.base32,
      });
    }
  );

  app.post(
    '/v1/auth/2fa/verify',
    { preHandler: authGuard },
    async (request, reply) => {
      const auth = request.auth!;
      const body = parseStrict(totpCodeRequestSchema, request.body, reply, request);
      if (!body) return;

      const user = await store.findUserById(auth.userId);
      if (!user || !user.totpSecretEnc) {
        return reply.status(400).send({
          error: '2FA setup has not been initiated.',
          code: 'TOTP_NOT_SETUP',
          requestId: request.id,
        });
      }

      const secretBase32 = decryptTotpSecret(
        user.totpSecretEnc,
        config.TOTP_ENCRYPTION_KEY
      );
      const totp = new TOTP({
        issuer: 'Flowly',
        label: user.email,
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
        secret: Secret.fromBase32(secretBase32),
      });
      if (totp.validate({ token: body.totpCode, window: 1 }) === null) {
        return reply.status(400).send({
          error: 'Invalid 2FA verification code.',
          code: 'INVALID_TOTP',
          requestId: request.id,
        });
      }

      await store.setTotpSecret(user.id, user.totpSecretEnc, true);
      await store.appendAuditEvent({
        userId: user.id,
        deviceId: auth.deviceId,
        eventType: 'TOTP_ENABLED',
        ipHash: hashIp(request.ip, config),
      });

      return sendValidated(reply, 200, messageResponseSchema, {
        message: 'Two-factor authentication is now active.',
      });
    }
  );

  app.post(
    '/v1/auth/2fa/disable',
    { preHandler: authGuard },
    async (request, reply) => {
      const auth = request.auth!;
      const body = parseStrict(
        totpDisableRequestSchema,
        request.body,
        reply,
        request
      );
      if (!body) return;

      const user = await store.findUserById(auth.userId);
      if (!user || !user.totpEnabled || !user.totpSecretEnc) {
        return reply.status(400).send({
          error: '2FA is not currently enabled.',
          requestId: request.id,
        });
      }

      const validPw = await verifyPassword(user.passwordHash, body.password);
      const secretBase32 = decryptTotpSecret(
        user.totpSecretEnc,
        config.TOTP_ENCRYPTION_KEY
      );
      const totp = new TOTP({
        issuer: 'Flowly',
        label: user.email,
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
        secret: Secret.fromBase32(secretBase32),
      });
      const validTotp = totp.validate({ token: body.totpCode, window: 1 }) !== null;

      if (!validPw || !validTotp) {
        return reply.status(401).send({
          error: 'Invalid credentials.',
          code: 'INVALID_CREDENTIALS',
          requestId: request.id,
        });
      }

      await store.setTotpSecret(user.id, null, false);
      await store.appendAuditEvent({
        userId: user.id,
        deviceId: auth.deviceId,
        eventType: 'TOTP_DISABLED',
        ipHash: hashIp(request.ip, config),
      });

      return sendValidated(reply, 200, messageResponseSchema, {
        message: 'Two-factor authentication disabled.',
      });
    }
  );
}
