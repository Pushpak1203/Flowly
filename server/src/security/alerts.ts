import { FastifyBaseLogger } from 'fastify';
import { AppConfig } from '../config';

export type SecurityAlertType =
  | 'BRUTE_FORCE_LOCKOUT'
  | 'TOKEN_REUSE_DETECTED'
  | 'UNUSUAL_SYNC_VOLUME';

export interface SecurityAlert {
  type: SecurityAlertType;
  userId: string | null;
  ipHash: string | null;
  detail: string;
}

export async function emitSecurityAlert(
  alert: SecurityAlert,
  logger: FastifyBaseLogger,
  config: AppConfig
): Promise<void> {
  // Log only non-sensitive metadata (no emails, no tokens, no health payloads)
  logger.warn({ securityAlert: alert }, `Security alert: ${alert.type}`);

  if (config.ALERT_WEBHOOK_URL) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    try {
      await fetch(config.ALERT_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          service: 'flowly-api',
          timestamp: new Date().toISOString(),
          ...alert,
        }),
        signal: controller.signal,
      });
    } catch {
      // Alert webhook failure must not crash request handling
    } finally {
      clearTimeout(timer);
    }
  }
}
