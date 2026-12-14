import { FastifyReply, FastifyRequest } from 'fastify';
import { AppConfig } from '../config';
import { FlowlyStore } from '../db/repository';
import { SecurityCache } from '../security/cache';
import { verifyAccessToken } from '../security/tokens';

export interface AuthContext {
  userId: string;
  deviceId: string;
  jti: string;
  iat: number;
  exp: number;
  emailVerified: boolean;
}

declare module 'fastify' {
  interface FastifyRequest {
    auth?: AuthContext;
  }
}

export function createAuthGuard(opts: {
  config: AppConfig;
  store: FlowlyStore;
  cache: SecurityCache;
  requireVerifiedEmail?: boolean;
}) {
  return async function authGuard(
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> {
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return reply
        .status(401)
        .send({ error: 'Authentication required', requestId: request.id });
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token || token.length > 4096) {
      return reply
        .status(401)
        .send({ error: 'Invalid authentication token', requestId: request.id });
    }

    try {
      const claims = await verifyAccessToken(token, opts.config);

      if (await opts.cache.isJwtDenied(claims.jti)) {
        return reply
          .status(401)
          .send({ error: 'Session has been revoked', requestId: request.id });
      }

      const revokedBefore = await opts.cache.getUserRevokedBefore(claims.sub);
      if (revokedBefore !== null && claims.iat <= revokedBefore) {
        return reply
          .status(401)
          .send({ error: 'Session has been revoked', requestId: request.id });
      }

      const [user, device] = await Promise.all([
        opts.store.findUserById(claims.sub),
        opts.store.findDeviceForUser(claims.sub, claims.did),
      ]);

      if (!user || !device || device.revokedAt !== null) {
        return reply
          .status(401)
          .send({ error: 'Session is no longer active', requestId: request.id });
      }

      const emailVerified = user.emailVerifiedAt !== null;
      if (opts.requireVerifiedEmail && !emailVerified) {
        return reply.status(403).send({
          error: 'Email verification required before syncing',
          code: 'EMAIL_NOT_VERIFIED',
          requestId: request.id,
        });
      }

      await opts.store.touchDevice(claims.sub, claims.did);

      request.auth = {
        userId: claims.sub,
        deviceId: claims.did,
        jti: claims.jti,
        iat: claims.iat,
        exp: claims.exp,
        emailVerified,
      };
    } catch {
      return reply
        .status(401)
        .send({ error: 'Invalid or expired access token', requestId: request.id });
    }
  };
}
