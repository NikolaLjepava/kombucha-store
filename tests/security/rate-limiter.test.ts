import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import type { Ratelimit } from "@upstash/ratelimit";
import {
  RATE_LIMIT_REQUESTS,
  RATE_LIMIT_WINDOW,
  GLOBAL_RATE_LIMIT_REQUESTS,
  GLOBAL_RATE_LIMIT_WINDOW,
  RATE_LIMIT_TIMEOUT,
} from "@/constants/security.constants";

const mockLimit = jest.fn<Ratelimit["limit"]>();
const mockRedisClient = {};
const mockRedisFromEnv = jest.fn(() => mockRedisClient);
const mockSlidingWindow = jest.fn((requests: number, window: string) => ({
  requests,
  window,
}));
const MockRatelimit = jest.fn((config: unknown) => ({
  config,
  limit: mockLimit,
}));

jest.doMock("@upstash/redis", () => ({
  __esModule: true,
  Redis: { fromEnv: mockRedisFromEnv },
}));
jest.doMock("@upstash/ratelimit", () => ({
  __esModule: true,
  Ratelimit: Object.assign(MockRatelimit, { slidingWindow: mockSlidingWindow }),
}));

describe("rate limiting", () => {
  let checkRateLimit: typeof import("@/security/rate-limiter").checkRateLimit;
  let checkGlobalRateLimit: typeof import("@/security/rate-limiter").checkGlobalRateLimit;
  const reset = 1_800_000_000_000;
  const allowedResult = {
    success: true,
    limit: 5,
    remaining: 4,
    reset,
    pending: Promise.resolve(),
  };
  const globalResult = { ...allowedResult, limit: 30, remaining: 29 };

  beforeEach(async () => {
    jest.resetModules();
    jest.clearAllMocks();
    mockLimit.mockReset();
    mockLimit.mockResolvedValue(allowedResult);
    ({ checkRateLimit, checkGlobalRateLimit } =
      await import("@/security/rate-limiter"));
  });

  describe("checkRateLimit", () => {
    it("should initialize Redis from environment variables", async () => {
      await checkRateLimit("client-1");
      expect(mockRedisFromEnv).toHaveBeenCalledTimes(1);
    });
    it("should configure the sliding window algorithm", async () => {
      await checkRateLimit("client-1");
      expect(mockSlidingWindow).toHaveBeenCalledWith(
        RATE_LIMIT_REQUESTS,
        RATE_LIMIT_WINDOW,
      );
    });
    it("should configure the rate limiter correctly", async () => {
      await checkRateLimit("client-1");
      expect(MockRatelimit).toHaveBeenCalledWith({
        redis: mockRedisClient,
        limiter: { requests: RATE_LIMIT_REQUESTS, window: RATE_LIMIT_WINDOW },
        analytics: false,
        prefix: "kombucha:orders",
        timeout: RATE_LIMIT_TIMEOUT,
      });
    });
    it("should forward the client identifier", async () => {
      await checkRateLimit("192.0.2.10");
      expect(mockLimit).toHaveBeenCalledWith("192.0.2.10");
    });
    it("should return an allowed rate limit result", async () => {
      expect(await checkRateLimit("client-1")).toEqual({
        allowed: true,
        limit: 5,
        remaining: 4,
        reset,
      });
    });
    it("should return a rejected rate limit result", async () => {
      mockLimit.mockResolvedValue({
        ...allowedResult,
        success: false,
        remaining: 0,
      });
      expect(await checkRateLimit("client-1")).toEqual({
        allowed: false,
        limit: 5,
        remaining: 0,
        reset,
      });
    });
    it("should reuse the initialized rate limiter", async () => {
      await checkRateLimit("client-1");
      await checkRateLimit("client-2");
      expect(mockRedisFromEnv).toHaveBeenCalledTimes(1);
      expect(MockRatelimit).toHaveBeenCalledTimes(1);
      expect(mockLimit).toHaveBeenCalledTimes(2);
    });
    it("should propagate Redis failures", async () => {
      mockLimit.mockRejectedValue(new Error("Redis unavailable"));
      await expect(checkRateLimit("client-1")).rejects.toThrow(
        "Redis unavailable",
      );
    });
    it("should reject timed-out rate limit checks", async () => {
      mockLimit.mockResolvedValue({ ...allowedResult, reason: "timeout" });
      await expect(checkRateLimit("client-1")).rejects.toThrow(
        "Rate limiting request timed out.",
      );
    });
  });

  describe("checkGlobalRateLimit", () => {
    it("should configure the global sliding window", async () => {
      await checkGlobalRateLimit();
      expect(mockSlidingWindow).toHaveBeenCalledWith(
        GLOBAL_RATE_LIMIT_REQUESTS,
        GLOBAL_RATE_LIMIT_WINDOW,
      );
    });
    it("should configure a separate global namespace", async () => {
      await checkGlobalRateLimit();
      expect(MockRatelimit).toHaveBeenCalledWith({
        redis: mockRedisClient,
        limiter: {
          requests: GLOBAL_RATE_LIMIT_REQUESTS,
          window: GLOBAL_RATE_LIMIT_WINDOW,
        },
        analytics: false,
        prefix: "kombucha:orders:global",
        timeout: RATE_LIMIT_TIMEOUT,
      });
    });
    it("should use a shared global identifier", async () => {
      await checkGlobalRateLimit();
      expect(mockLimit).toHaveBeenCalledWith("all-clients");
    });
    it("should return an allowed global result", async () => {
      mockLimit.mockResolvedValue(globalResult);
      expect(await checkGlobalRateLimit()).toEqual({
        allowed: true,
        limit: 30,
        remaining: 29,
        reset,
      });
    });
    it("should return a rejected global result", async () => {
      mockLimit.mockResolvedValue({
        ...globalResult,
        success: false,
        remaining: 0,
      });
      expect(await checkGlobalRateLimit()).toEqual({
        allowed: false,
        limit: 30,
        remaining: 0,
        reset,
      });
    });
    it("should reuse the global limiter", async () => {
      await checkGlobalRateLimit();
      await checkGlobalRateLimit();
      expect(MockRatelimit).toHaveBeenCalledTimes(1);
      expect(mockLimit).toHaveBeenCalledTimes(2);
    });
    it("should share Redis between separate limiter instances", async () => {
      await checkRateLimit("client-1");
      await checkGlobalRateLimit();
      expect(mockRedisFromEnv).toHaveBeenCalledTimes(1);
      expect(MockRatelimit).toHaveBeenCalledTimes(2);
      expect(MockRatelimit.mock.calls[0][0]).toEqual(
        expect.objectContaining({
          redis: mockRedisClient,
          prefix: "kombucha:orders",
        }),
      );
      expect(MockRatelimit.mock.calls[1][0]).toEqual(
        expect.objectContaining({
          redis: mockRedisClient,
          prefix: "kombucha:orders:global",
        }),
      );
    });
    it("should propagate global Redis failures", async () => {
      mockLimit.mockRejectedValue(new Error("Redis unavailable"));
      await expect(checkGlobalRateLimit()).rejects.toThrow("Redis unavailable");
    });
    it("should reject timed-out global checks", async () => {
      mockLimit.mockResolvedValue({ ...globalResult, reason: "timeout" });
      await expect(checkGlobalRateLimit()).rejects.toThrow(
        "Rate limiting request timed out.",
      );
    });
  });
});
