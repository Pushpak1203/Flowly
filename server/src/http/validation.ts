import { FastifyReply, FastifyRequest } from 'fastify';
import { ZodType } from 'zod';
import { AppConfig } from '../config';
import { SecurityCache } from '../security/cache';
import { hmacSha256Hex } from '../security/crypto';

export function hashIp(ip: string, config: AppConfig): string {
  return hmacSha256Hex(config.SERVER_PEPPER_KEY, ip).slice(0, 24);
}

export async function enforceRateLimit(opts: {
  cache: SecurityCache;
  key: string;
  limit: number;
  windowSeconds: number;
  reply: FastifyReply;
  requestId: string;
}): Promise<boolean> {
  const res = await opts.cache.consumeRateLimit(
    opts.key,
    opts.limit,
    opts.windowSeconds
  );
  if (!res.allowed) {
    opts.reply.header('Retry-After', String(res.retryAfterSeconds));
    opts.reply.status(429).send({
      error: 'Too many requests. Please slow down and try again shortly.',
      code: 'RATE_LIMITED',
      requestId: opts.requestId,
    });
    return false;
  }
  return true;
}

export function parseStrict<T>(
  schema: ZodType<T>,
  payload: unknown,
  reply: FastifyReply,
  request: FastifyRequest
): T | null {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    reply.status(400).send({
      error: 'Invalid request payload',
      code: 'VALIDATION_ERROR',
      requestId: request.id,
    });
    return null;
  }
  return parsed.data;
}

export function sendValidated<T>(
  reply: FastifyReply,
  statusCode: number,
  schema: ZodType<T>,
  data: T
) {
  const validated = schema.parse(data);
  return reply.status(statusCode).send(validated);
}

export async function enforceMinimumDuration(
  startedAtMs: number,
  minimumMs: number
): Promise<void> {
  if (minimumMs <= 0) return;
  const elapsed = Date.now() - startedAtMs;
  if (elapsed < minimumMs) {
    await new Promise((resolve) => setTimeout(resolve, minimumMs - elapsed));
  }
}
