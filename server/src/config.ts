import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().optional(),
  REDIS_URL: z.string().optional(),
  JWT_SECRET: z.string().min(32),
  SERVER_PEPPER_KEY: z.string().min(32),
  TOTP_ENCRYPTION_KEY: z.string().min(32),
  CORS_ALLOW_ORIGIN: z.string().default(''),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce
    .number()
    .int()
    .min(60)
    .max(900)
    .default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  ARGON2_MEMORY_KIB: z.coerce.number().int().min(1024).default(65536),
  ARGON2_TIME_COST: z.coerce.number().int().min(2).default(3),
  ARGON2_PARALLELISM: z.coerce.number().int().min(1).default(1),
  HIBP_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  UNIFORM_AUTH_DELAY_MS: z.coerce.number().int().min(0).max(2000).default(200),
  ALERT_WEBHOOK_URL: z.string().url().optional().or(z.literal('')),
});

export type AppConfig = z.infer<typeof envSchema>;

export function loadConfig(
  overrides: Partial<Record<keyof z.input<typeof envSchema>, string>> = {}
): AppConfig {
  const merged = { ...process.env, ...overrides };
  return envSchema.parse(merged);
}
