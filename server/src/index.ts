import { buildApp } from './app';
import { loadConfig } from './config';
import { PostgresFlowlyStore } from './db/postgresStore';
import { InMemorySecurityCache, RedisSecurityCache } from './security/cache';
import { SafeNoopMailer } from './security/mailer';

async function main() {
  const config = loadConfig();
  if (!config.DATABASE_URL) {
    throw new Error('DATABASE_URL is required to start Flowly API server');
  }

  const store = new PostgresFlowlyStore(config.DATABASE_URL);
  const cache = config.REDIS_URL
    ? new RedisSecurityCache(config.REDIS_URL)
    : new InMemorySecurityCache();
  const mailer = new SafeNoopMailer();

  const app = await buildApp({ config, store, cache, mailer });

  const shutdown = async () => {
    await app.close();
    await store.close();
    await cache.close();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  await app.listen({ port: config.PORT, host: config.HOST });
}

main().catch((err) => {
  process.stderr.write(`Fatal startup error: ${String(err)}\n`);
  process.exit(1);
});
