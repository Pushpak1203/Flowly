import { FastifyInstance } from 'fastify';
import { AppConfig } from '../config';
import { FlowlyStore } from '../db/repository';
import { createAuthGuard } from '../http/authMiddleware';
import { hashIp, parseStrict, sendValidated } from '../http/validation';
import {
  deviceIdParamSchema,
  devicesListResponseSchema,
  messageResponseSchema,
} from '../schemas/v1';
import { SecurityCache } from '../security/cache';

export async function registerDeviceRoutes(
  app: FastifyInstance,
  deps: { config: AppConfig; store: FlowlyStore; cache: SecurityCache }
): Promise<void> {
  const { config, store, cache } = deps;
  const authGuard = createAuthGuard({ config, store, cache });

  app.get('/v1/devices', { preHandler: authGuard }, async (request, reply) => {
    const auth = request.auth!;
    const rows = await store.listDevicesForUser(auth.userId);
    return sendValidated(reply, 200, devicesListResponseSchema, {
      devices: rows.map((d) => ({
        id: d.id,
        label: d.label,
        lastSeenAt: d.lastSeenAt.toISOString(),
        revokedAt: d.revokedAt ? d.revokedAt.toISOString() : null,
        createdAt: d.createdAt.toISOString(),
        isCurrent: d.id === auth.deviceId,
      })),
    });
  });

  app.delete(
    '/v1/devices/:deviceId',
    { preHandler: authGuard },
    async (request, reply) => {
      const auth = request.auth!;
      const params = parseStrict(
        deviceIdParamSchema,
        request.params,
        reply,
        request
      );
      if (!params) return;

      // Always scoped to auth.userId -> prevents cross-user IDOR
      const revoked = await store.revokeDevice(auth.userId, params.deviceId);
      if (!revoked) {
        return reply.status(404).send({
          error: 'Device not found.',
          code: 'NOT_FOUND',
          requestId: request.id,
        });
      }

      await store.appendAuditEvent({
        userId: auth.userId,
        deviceId: auth.deviceId,
        eventType: 'DEVICE_REVOKED',
        ipHash: hashIp(request.ip, config),
        metadata: { revokedDeviceId: params.deviceId },
      });

      return sendValidated(reply, 200, messageResponseSchema, {
        message: 'Device session revoked.',
      });
    }
  );
}
