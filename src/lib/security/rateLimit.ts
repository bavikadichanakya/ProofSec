import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

export interface RateLimitConfig {
  key: string;
  action: string;
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  reset: number;
}

const memoryBuckets = new Map<string, { count: number; resetTime: number }>();

/**
 * Fast in-memory rate limiter for API routes, proxy traffic, and DB-offline fallback.
 */
export function checkInMemoryRateLimit(config: RateLimitConfig): RateLimitResult {
  const bucketKey = `${config.action}:${config.key}`;
  const now = Date.now();
  let record = memoryBuckets.get(bucketKey);

  if (!record || now > record.resetTime) {
    record = { count: 1, resetTime: now + config.windowMs };
    memoryBuckets.set(bucketKey, record);
    return {
      allowed: true,
      remaining: Math.max(0, config.limit - 1),
      reset: record.resetTime,
    };
  }

  if (record.count >= config.limit) {
    return {
      allowed: false,
      remaining: 0,
      reset: record.resetTime,
    };
  }

  record.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, config.limit - record.count),
    reset: record.resetTime,
  };
}

export function resetInMemoryRateLimits(): void {
  memoryBuckets.clear();
}

/**
 * Persistent rate limiter backed by PostgreSQL/Prisma with automatic
 * in-memory fallback when the database is unavailable.
 */
export async function checkRateLimitWithResult(config: RateLimitConfig): Promise<RateLimitResult> {
  if (!process.env.DATABASE_URL) {
    return checkInMemoryRateLimit(config);
  }

  const now = new Date();
  const windowEnd = new Date(now.getTime() + config.windowMs);

  try {
    const record = await prisma.rateLimit.findUnique({
      where: {
        key_action: {
          key: config.key,
          action: config.action,
        },
      },
    });

    if (!record) {
      await prisma.rateLimit.create({
        data: {
          key: config.key,
          action: config.action,
          count: 1,
          windowEnd,
        },
      });
      return {
        allowed: true,
        remaining: Math.max(0, config.limit - 1),
        reset: windowEnd.getTime(),
      };
    }

    if (now > record.windowEnd) {
      await prisma.rateLimit.update({
        where: { id: record.id },
        data: {
          count: 1,
          windowEnd,
        },
      });
      return {
        allowed: true,
        remaining: Math.max(0, config.limit - 1),
        reset: windowEnd.getTime(),
      };
    }

    if (record.count >= config.limit) {
      return {
        allowed: false,
        remaining: 0,
        reset: record.windowEnd.getTime(),
      };
    }

    await prisma.rateLimit.update({
      where: { id: record.id },
      data: {
        count: { increment: 1 },
      },
    });

    return {
      allowed: true,
      remaining: Math.max(0, config.limit - (record.count + 1)),
      reset: record.windowEnd.getTime(),
    };
  } catch (error) {
    logger.warn("Database rate limit check failed; falling back to in-memory limiter", {
      action: config.action,
      error: error instanceof Error ? error.message : String(error),
    });
    return checkInMemoryRateLimit(config);
  }
}

export async function checkRateLimit(config: RateLimitConfig): Promise<boolean> {
  const res = await checkRateLimitWithResult(config);
  return res.allowed;
}
