import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

import {
  RATE_LIMIT_REQUESTS,
  RATE_LIMIT_WINDOW,
  GLOBAL_RATE_LIMIT_REQUESTS,
  GLOBAL_RATE_LIMIT_WINDOW,
  RATE_LIMIT_TIMEOUT,
} from "@/constants/security.constants";

let redis: Redis | undefined;
let rateLimiter: Ratelimit | undefined;
let globalRateLimiter: Ratelimit | undefined;

function getRedis(): Redis {
  if (!redis) {
    redis = Redis.fromEnv();
  }

  return redis;
}

function getRateLimiter(): Ratelimit {
  if (!rateLimiter) {
    rateLimiter = new Ratelimit({
      redis: getRedis(),
      limiter: Ratelimit.slidingWindow(RATE_LIMIT_REQUESTS, RATE_LIMIT_WINDOW),
      analytics: false,
      prefix: "kombucha:orders",
      timeout: RATE_LIMIT_TIMEOUT,
    });
  }

  return rateLimiter;
}

function getGlobalRateLimiter(): Ratelimit {
  if (!globalRateLimiter) {
    globalRateLimiter = new Ratelimit({
      redis: getRedis(),
      limiter: Ratelimit.slidingWindow(
        GLOBAL_RATE_LIMIT_REQUESTS,
        GLOBAL_RATE_LIMIT_WINDOW,
      ),
      analytics: false,
      prefix: "kombucha:orders:global",
      timeout: RATE_LIMIT_TIMEOUT,
    });
  }

  return globalRateLimiter;
}

async function executeRateLimit(limiter: Ratelimit, identifier: string) {
  const result = await limiter.limit(identifier);

  if (result.reason === "timeout") {
    throw new Error("Rate limiting request timed out.");
  }

  return {
    allowed: result.success,
    limit: result.limit,
    remaining: result.remaining,
    reset: result.reset,
  };
}

export async function checkRateLimit(identifier: string) {
  return executeRateLimit(getRateLimiter(), identifier);
}

export async function checkGlobalRateLimit() {
  return executeRateLimit(getGlobalRateLimiter(), "all-clients");
}
