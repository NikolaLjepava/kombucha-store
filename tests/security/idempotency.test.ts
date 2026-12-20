import { describe, it, expect } from "@jest/globals";
import { getIdempotencyKey } from "@/security/idempotency";

describe("getIdempotencyKey", () => {
  const validKey = "550e8400-e29b-41d4-a716-446655440000";

  function createRequest(key?: string): Request {
    const headers = new Headers();

    if (key !== undefined) {
      headers.set("Idempotency-Key", key);
    }

    return new Request("http://localhost:3000/api/orders", { headers });
  }

  it("should accept a valid UUID v4", () => {
    expect(getIdempotencyKey(createRequest(validKey))).toBe(validKey);
  });

  it("should normalize uppercase UUIDs", () => {
    expect(getIdempotencyKey(createRequest(validKey.toUpperCase()))).toBe(
      validKey,
    );
  });

  it.each([
    undefined,
    "",
    "invalid",
    "123",
    "550e8400-e29b-11d4-a716-446655440000",
    "550e8400-e29b-41d4-0716-446655440000",
  ])("should reject invalid keys: %p", (key) => {
    expect(getIdempotencyKey(createRequest(key))).toBeNull();
  });
});
