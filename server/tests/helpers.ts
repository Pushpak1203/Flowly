import { buildApp } from '../src/app';
import { loadConfig } from '../src/config';
import { InMemoryFlowlyStore } from '../src/db/memoryStore';
import { InMemorySecurityCache } from '../src/security/cache';
import { InMemoryTestMailer } from '../src/security/mailer';

export async function createTestHarness() {
  const config = loadConfig({
    NODE_ENV: 'test',
    JWT_SECRET: 'test-jwt-secret-key-at-least-32-chars-long-001',
    SERVER_PEPPER_KEY: 'test-pepper-secret-key-at-least-32-chars-002',
    TOTP_ENCRYPTION_KEY: 'test-totp-secret-key-at-least-32-chars-003',
    ARGON2_MEMORY_KIB: '4096',
    ARGON2_TIME_COST: '2',
    ARGON2_PARALLELISM: '1',
    HIBP_ENABLED: 'false',
    UNIFORM_AUTH_DELAY_MS: '0',
    CORS_ALLOW_ORIGIN: 'https://admin.flowly.local',
  });
  const store = new InMemoryFlowlyStore();
  const cache = new InMemorySecurityCache();
  const mailer = new InMemoryTestMailer();
  const app = await buildApp({ config, store, cache, mailer });
  await app.ready();
  return { app, store, cache, mailer, config };
}
