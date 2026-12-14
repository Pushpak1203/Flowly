import { FastifyInstance } from 'fastify';
import { AppConfig } from '../config';
import { FlowlyStore } from '../db/repository';
import { createAuthGuard } from '../http/authMiddleware';
import {
  enforceRateLimit,
  hashIp,
  parseStrict,
  sendValidated,
} from '../http/validation';
import {
  getKeysResponseSchema,
  putKeysRequestSchema,
  syncPullQuerySchema,
  syncPullResponseSchema,
  syncPushRequestSchema,
  syncPushResponseSchema,
} from '../schemas/v1';
import { emitSecurityAlert } from '../security/alerts';
import { SecurityCache } from '../security/cache';

export async function registerSyncRoutes(
  app: FastifyInstance,
  deps: { config: AppConfig; store: FlowlyStore; cache: SecurityCache }
): Promise<void> {
  const { config, store, cache } = deps;
  const verifiedGuard = createAuthGuard({
    config,
    store,
    cache,
    requireVerifiedEmail: true,
  });

  app.put('/v1/keys', { preHandler: verifiedGuard }, async (request, reply) => {
    const auth = request.auth!;
    const body = parseStrict(putKeysRequestSchema, request.body, reply, request);
    if (!body) return;

    const stored = [];
    for (const k of body.keys) {
      const saved = await store.upsertWrappedKey({
        userId: auth.userId,
        keyType: k.keyType,
        wrappedDekB64: k.wrappedDekB64,
        nonceB64: k.nonceB64,
        saltB64: k.saltB64,
        kdfParams: k.kdfParams,
        version: k.version,
      });
      stored.push({
        keyType: saved.keyType,
        wrappedDekB64: saved.wrappedDekB64,
        nonceB64: saved.nonceB64,
        saltB64: saved.saltB64,
        kdfParams: saved.kdfParams,
        version: saved.version,
        updatedAt: saved.updatedAt.toISOString(),
      });
    }

    await store.appendAuditEvent({
      userId: auth.userId,
      deviceId: auth.deviceId,
      eventType: 'WRAPPED_KEYS_UPDATED',
      ipHash: hashIp(request.ip, config),
    });

    return sendValidated(reply, 200, getKeysResponseSchema, { keys: stored });
  });

  app.get('/v1/keys', { preHandler: verifiedGuard }, async (request, reply) => {
    const auth = request.auth!;
    const rows = await store.getWrappedKeys(auth.userId);
    return sendValidated(reply, 200, getKeysResponseSchema, {
      keys: rows.map((saved) => ({
        keyType: saved.keyType,
        wrappedDekB64: saved.wrappedDekB64,
        nonceB64: saved.nonceB64,
        saltB64: saved.saltB64,
        kdfParams: saved.kdfParams,
        version: saved.version,
        updatedAt: saved.updatedAt.toISOString(),
      })),
    });
  });

  app.post(
    '/v1/sync/push',
    { preHandler: verifiedGuard },
    async (request, reply) => {
      const auth = request.auth!;
      const ipHash = hashIp(request.ip, config);

      const allowed = await enforceRateLimit({
        cache,
        key: `sync:push:${auth.userId}`,
        limit: 120,
        windowSeconds: 60,
        reply,
        requestId: request.id,
      });
      if (!allowed) {
        await emitSecurityAlert(
          {
            type: 'UNUSUAL_SYNC_VOLUME',
            userId: auth.userId,
            ipHash,
            detail: 'Sync push rate threshold exceeded',
          },
          request.log,
          config
        );
        return;
      }

      const body = parseStrict(syncPushRequestSchema, request.body, reply, request);
      if (!body) return;

      const result = await store.pushEncryptedRecords(
        auth.userId,
        body.records.map((r) => ({ ...r, deleted: r.deleted ?? false }))
      );
      return sendValidated(reply, 200, syncPushResponseSchema, result);
    }
  );

  app.get(
    '/v1/sync/pull',
    { preHandler: verifiedGuard },
    async (request, reply) => {
      const auth = request.auth!;
      const allowed = await enforceRateLimit({
        cache,
        key: `sync:pull:${auth.userId}`,
        limit: 180,
        windowSeconds: 60,
        reply,
        requestId: request.id,
      });
      if (!allowed) return;

      const query = parseStrict(
        syncPullQuerySchema,
        request.query,
        reply,
        request
      );
      if (!query) return;

      const pulled = await store.pullEncryptedRecords(
        auth.userId,
        query.cursor ?? 0,
        query.limit ?? 50
      );

      return sendValidated(reply, 200, syncPullResponseSchema, {
        records: pulled.records.map((r) => ({
          recordId: r.recordId,
          ciphertextB64: r.ciphertextB64,
          nonceB64: r.nonceB64,
          schemaVersion: r.schemaVersion,
          version: r.version,
          serverSeq: r.serverSeq,
          updatedAt: r.updatedAt.toISOString(),
          deleted: r.deletedAt !== null,
        })),
        nextCursor: pulled.nextCursor,
        hasMore: pulled.hasMore,
      });
    }
  );
}
