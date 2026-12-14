import { FastifyInstance } from 'fastify';
import { AppConfig } from '../config';
import { FlowlyStore } from '../db/repository';
import { createAuthGuard } from '../http/authMiddleware';
import { hashIp, parseStrict, sendValidated } from '../http/validation';
import {
  deleteAccountRequestSchema,
  exportResponseSchema,
  messageResponseSchema,
} from '../schemas/v1';
import { SecurityCache } from '../security/cache';
import { verifyPassword } from '../security/crypto';

export async function registerAccountRoutes(
  app: FastifyInstance,
  deps: { config: AppConfig; store: FlowlyStore; cache: SecurityCache }
): Promise<void> {
  const { config, store, cache } = deps;
  const authGuard = createAuthGuard({ config, store, cache });

  app.get(
    '/v1/account/export',
    { preHandler: authGuard },
    async (request, reply) => {
      const auth = request.auth!;
      const bundle = await store.exportUserBundle(auth.userId);

      await store.appendAuditEvent({
        userId: auth.userId,
        deviceId: auth.deviceId,
        eventType: 'ACCOUNT_EXPORTED',
        ipHash: hashIp(request.ip, config),
      });

      return sendValidated(reply, 200, exportResponseSchema, {
        exportedAt: new Date().toISOString(),
        privacyNote:
          'All health records in this export are end-to-end encrypted ciphertexts. Only your E2EE passphrase or recovery key can decrypt them.',
        user: bundle.user,
        devices: bundle.devices.map((d) => ({
          id: d.id,
          label: d.label,
          lastSeenAt: d.lastSeenAt.toISOString(),
          revokedAt: d.revokedAt ? d.revokedAt.toISOString() : null,
          createdAt: d.createdAt.toISOString(),
        })),
        wrappedKeys: bundle.wrappedKeys.map((wk) => ({
          keyType: wk.keyType,
          wrappedDekB64: wk.wrappedDekB64,
          nonceB64: wk.nonceB64,
          saltB64: wk.saltB64,
          kdfParams: wk.kdfParams,
          version: wk.version,
          updatedAt: wk.updatedAt.toISOString(),
        })),
        records: bundle.records.map((r) => ({
          recordId: r.recordId,
          ciphertextB64: r.ciphertextB64,
          nonceB64: r.nonceB64,
          schemaVersion: r.schemaVersion,
          version: r.version,
          serverSeq: r.serverSeq,
          updatedAt: r.updatedAt.toISOString(),
          deleted: r.deletedAt !== null,
        })),
      });
    }
  );

  app.delete(
    '/v1/account',
    { preHandler: authGuard },
    async (request, reply) => {
      const auth = request.auth!;
      const body = parseStrict(
        deleteAccountRequestSchema,
        request.body,
        reply,
        request
      );
      if (!body) return;

      const user = await store.findUserById(auth.userId);
      if (!user) {
        return reply.status(401).send({ error: 'Unauthorized', requestId: request.id });
      }

      const validPassword = await verifyPassword(user.passwordHash, body.password);
      if (!validPassword) {
        return reply.status(401).send({
          error: 'Invalid credentials.',
          code: 'INVALID_CREDENTIALS',
          requestId: request.id,
        });
      }

      await cache.setUserRevokedBefore(
        auth.userId,
        Math.floor(Date.now() / 1000),
        config.ACCESS_TOKEN_TTL_SECONDS + 60
      );
      await store.hardDeleteUser(auth.userId);

      return sendValidated(reply, 200, messageResponseSchema, {
        message: 'Your account and all encrypted cloud data have been permanently deleted.',
      });
    }
  );
}
