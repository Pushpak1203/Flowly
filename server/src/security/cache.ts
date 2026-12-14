import Redis from 'ioredis';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface SecurityCache {
  consumeRateLimit(
    key: string,
    limit: number,
    windowSeconds: number
  ): Promise<RateLimitResult>;
  denyJwt(jti: string, ttlSeconds: number): Promise<void>;
  isJwtDenied(jti: string): Promise<boolean>;
  setUserRevokedBefore(
    userId: string,
    epochSeconds: number,
    ttlSeconds: number
  ): Promise<void>;
  getUserRevokedBefore(userId: string): Promise<number | null>;
  close(): Promise<void>;
}

export class InMemorySecurityCache implements SecurityCache {
  private readonly limits = new Map<
    string,
    { count: number; expiresAtMs: number }
  >();
  private readonly deniedJtis = new Map<string, number>();
  private readonly revokedBefore = new Map<
    string,
    { epochSec: number; expiresAtMs: number }
  >();

  async consumeRateLimit(
    key: string,
    limit: number,
    windowSeconds: number
  ): Promise<RateLimitResult> {
    const now = Date.now();
    const existing = this.limits.get(key);
    if (!existing || existing.expiresAtMs <= now) {
      this.limits.set(key, {
        count: 1,
        expiresAtMs: now + windowSeconds * 1000,
      });
      return {
        allowed: true,
        remaining: Math.max(0, limit - 1),
        retryAfterSeconds: windowSeconds,
      };
    }

    existing.count += 1;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.expiresAtMs - now) / 1000)
    );
    return {
      allowed: existing.count <= limit,
      remaining: Math.max(0, limit - existing.count),
      retryAfterSeconds,
    };
  }

  async denyJwt(jti: string, ttlSeconds: number): Promise<void> {
    this.deniedJtis.set(jti, Date.now() + ttlSeconds * 1000);
  }

  async isJwtDenied(jti: string): Promise<boolean> {
    const exp = this.deniedJtis.get(jti);
    if (!exp) return false;
    if (exp <= Date.now()) {
      this.deniedJtis.delete(jti);
      return false;
    }
    return true;
  }

  async setUserRevokedBefore(
    userId: string,
    epochSeconds: number,
    ttlSeconds: number
  ): Promise<void> {
    this.revokedBefore.set(userId, {
      epochSec: epochSeconds,
      expiresAtMs: Date.now() + ttlSeconds * 1000,
    });
  }

  async getUserRevokedBefore(userId: string): Promise<number | null> {
    const entry = this.revokedBefore.get(userId);
    if (!entry) return null;
    if (entry.expiresAtMs <= Date.now()) {
      this.revokedBefore.delete(userId);
      return null;
    }
    return entry.epochSec;
  }

  async close(): Promise<void> {
    this.limits.clear();
    this.deniedJtis.clear();
    this.revokedBefore.clear();
  }
}

export class RedisSecurityCache implements SecurityCache {
  private readonly redis: Redis;

  constructor(redisUrl: string) {
    this.redis = new Redis(redisUrl, {
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false,
    });
  }

  async consumeRateLimit(
    key: string,
    limit: number,
    windowSeconds: number
  ): Promise<RateLimitResult> {
    const redisKey = `rl:${key}`;
    const count = await this.redis.incr(redisKey);
    if (count === 1) {
      await this.redis.expire(redisKey, windowSeconds);
    }
    const ttl = await this.redis.ttl(redisKey);
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      retryAfterSeconds: ttl > 0 ? ttl : windowSeconds,
    };
  }

  async denyJwt(jti: string, ttlSeconds: number): Promise<void> {
    await this.redis.set(`denylist:jti:${jti}`, '1', 'EX', Math.max(1, ttlSeconds));
  }

  async isJwtDenied(jti: string): Promise<boolean> {
    const val = await this.redis.get(`denylist:jti:${jti}`);
    return val === '1';
  }

  async setUserRevokedBefore(
    userId: string,
    epochSeconds: number,
    ttlSeconds: number
  ): Promise<void> {
    await this.redis.set(
      `revoked_before:${userId}`,
      String(epochSeconds),
      'EX',
      Math.max(1, ttlSeconds)
    );
  }

  async getUserRevokedBefore(userId: string): Promise<number | null> {
    const val = await this.redis.get(`revoked_before:${userId}`);
    return val ? Number(val) : null;
  }

  async close(): Promise<void> {
    await this.redis.quit();
  }
}
