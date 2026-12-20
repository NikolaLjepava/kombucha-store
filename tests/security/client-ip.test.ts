import { describe, it, expect, beforeEach, afterEach } from "@jest/globals";
import { getClientIdentifier } from "@/security/client-ip";

describe("getClientIdentifier", () => {
  const originalEnv = process.env;

  function createRequest(headers: Record<string, string> = {}): Request {
    return new Request("http://localhost:3000/api/orders", { headers });
  }

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "production",
      NETLIFY: "true",
    };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("should return the local development identifier", () => {
    process.env = {
      ...process.env,
      NODE_ENV: "development",
    };

    expect(getClientIdentifier(createRequest())).toBe("local-development");
  });

  it("should return the local identifier in the test environment", () => {
    process.env = {
      ...process.env,
      NODE_ENV: "test",
    };

    expect(getClientIdentifier(createRequest())).toBe("local-development");
  });

  it("should accept a valid IPv4 address", () => {
    expect(
      getClientIdentifier(
        createRequest({
          "x-nf-client-connection-ip": "192.0.2.10",
        }),
      ),
    ).toBe("192.0.2.10");
  });

  it("should accept a valid IPv6 address", () => {
    expect(
      getClientIdentifier(
        createRequest({
          "x-nf-client-connection-ip": "2001:db8::1",
        }),
      ),
    ).toBe("2001:db8::1");
  });

  it("should reject an invalid IP address", () => {
    expect(
      getClientIdentifier(
        createRequest({
          "x-nf-client-connection-ip": "invalid-ip",
        }),
      ),
    ).toBe("unknown-client");
  });

  it("should handle a missing client IP header", () => {
    expect(getClientIdentifier(createRequest())).toBe("unknown-client");
  });

  it("should reject an empty client IP header", () => {
    expect(
      getClientIdentifier(
        createRequest({
          "x-nf-client-connection-ip": "",
        }),
      ),
    ).toBe("unknown-client");
  });

  it("should not trust arbitrary forwarded headers", () => {
    expect(
      getClientIdentifier(
        createRequest({
          "x-forwarded-for": "192.0.2.10",
          "x-real-ip": "192.0.2.20",
        }),
      ),
    ).toBe("unknown-client");
  });

  it("should ignore Netlify headers outside Netlify", () => {
    delete process.env.NETLIFY;

    expect(
      getClientIdentifier(
        createRequest({
          "x-nf-client-connection-ip": "192.0.2.10",
        }),
      ),
    ).toBe("unknown-client");
  });
});
