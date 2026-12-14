import crypto from 'node:crypto';
import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { AppConfig } from './config';
import { FlowlyStore } from './db/repository';
import { enforceRateLimit, hashIp, sendValidated } from './http/validation';
import { getPinoOptions } from './logger';
import { registerAccountRoutes } from './routes/account';
import { registerAuthRoutes } from './routes/auth';
import { registerDeviceRoutes } from './routes/devices';
import { registerSyncRoutes } from './routes/sync';
import { messageResponseSchema } from './schemas/v1';
import { SecurityCache } from './security/cache';
import { Mailer } from './security/mailer';

export interface BuildAppDeps {
  config: AppConfig;
  store: FlowlyStore;
  cache: SecurityCache;
  mailer: Mailer;
}

export async function buildApp(deps: BuildAppDeps): Promise<FastifyInstance> {
  const { config, store, cache, mailer } = deps;

  const app = Fastify({
    logger: getPinoOptions(config.NODE_ENV),
    disableRequestLogging: true,
    bodyLimit: 262144, // 256 KB max body size
    requestTimeout: 15000,
    connectionTimeout: 10000,
    genReqId: () => crypto.randomUUID(),
    trustProxy: true,
  });

  app.removeAllContentTypeParsers();
  app.addContentTypeParser(
    'application/json',
    { parseAs: 'string' },
    (req, body, done) => {
      try {
        const parsed = JSON.parse(body as string);
        done(null, parsed);
      } catch {
        const err = new Error('Malformed JSON payload') as Error & {
          statusCode?: number;
        };
        err.statusCode = 400;
        done(err, undefined);
      }
    }
  );

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
    hidePoweredBy: true,
    referrerPolicy: { policy: 'no-referrer' },
  });

  const allowedOrigins = config.CORS_ALLOW_ORIGIN.split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  await app.register(cors, {
    origin: (origin, cb) => {
      // Native mobile apps omit Origin header; web origins must match strict allow-list
      if (!origin) {
        cb(null, true);
        return;
      }
      if (allowedOrigins.includes(origin)) {
        cb(null, true);
        return;
      }
      cb(new Error('Origin not allowed'), false);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
  });

  // Global per-IP rate limit + safe non-body request log
  app.addHook('onRequest', async (request, reply) => {
    const ipHash = hashIp(request.ip, config);
    const allowed = await enforceRateLimit({
      cache,
      key: `global:ip:${ipHash}`,
      limit: 300,
      windowSeconds: 60,
      reply,
      requestId: request.id,
    });
    if (!allowed) return;
    request.log.info(
      { reqId: request.id, method: request.method, url: request.url.split('?')[0] },
      'incoming request'
    );
  });

  app.setErrorHandler((error, request, reply) => {
    const status =
      typeof (error as { statusCode?: number }).statusCode === 'number'
        ? (error as { statusCode: number }).statusCode
        : 500;

    if (status === 413) {
      return reply.status(413).send({
        error: 'Request payload exceeds 256 KB limit.',
        code: 'PAYLOAD_TOO_LARGE',
        requestId: request.id,
      });
    }

    if (status >= 400 && status < 500) {
      return reply.status(status).send({
        error: 'Bad request.',
        requestId: request.id,
      });
    }

    request.log.error({ err: error, reqId: request.id }, 'unhandled server error');
    return reply.status(500).send({
      error: 'Internal server error.',
      requestId: request.id,
    });
  });

  app.get('/v1/health', async (_request, reply) => {
    return sendValidated(reply, 200, messageResponseSchema, {
      message: 'ok',
    });
  });

  await registerAuthRoutes(app, { config, store, cache, mailer });
  await registerDeviceRoutes(app, { config, store, cache });
  await registerSyncRoutes(app, { config, store, cache });
  await registerAccountRoutes(app, { config, store, cache });

  return app;
}
