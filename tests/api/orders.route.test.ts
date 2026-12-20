import {
  describe,
  it,
  expect,
  jest,
  beforeEach,
  afterEach,
} from "@jest/globals";
import type { OrderRequest } from "@/types/order";
import {
  MIN_ORDER_QUANTITY,
  MAX_ORDER_QUANTITY,
} from "@/constants/order.constants";
import { MAX_REQUEST_BODY_SIZE } from "@/constants/security.constants";

const mockSendOrderEmail =
  jest.fn<typeof import("@/services/email.service").sendOrderEmail>();

jest.doMock("@/services/email.service", () => ({
  __esModule: true,
  sendOrderEmail: mockSendOrderEmail,
}));

const TEST_IDEMPOTENCY_KEY = "550e8400-e29b-41d4-a716-446655440000";

const mockCheckRateLimit =
  jest.fn<typeof import("@/security/rate-limiter").checkRateLimit>();

const mockCheckGlobalRateLimit =
  jest.fn<typeof import("@/security/rate-limiter").checkGlobalRateLimit>();

jest.doMock("@/security/rate-limiter", () => ({
  __esModule: true,
  checkRateLimit: mockCheckRateLimit,
  checkGlobalRateLimit: mockCheckGlobalRateLimit,
}));

describe("POST /api/orders", () => {
  let POST: typeof import("@/app/api/orders/route").POST;

  const validOrder: OrderRequest = {
    flavorId: "ginger",
    customerName: "Janez Novak",
    companyName: "Kavarna Ljubljana",
    email: "janez@example.com",
    quantity: 20,
    notes: "Dostava v petek.",
  };

  function createRequest(
    body: unknown,
    idempotencyKey: string | null = TEST_IDEMPOTENCY_KEY,
  ): Request {
    const headers = new Headers({
      "Content-Type": "application/json",
    });

    if (idempotencyKey !== null) {
      headers.set("Idempotency-Key", idempotencyKey);
    }

    return new Request("http://localhost:3000/api/orders", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
  }

  beforeEach(async () => {
    jest.clearAllMocks();

    mockSendOrderEmail.mockReset();
    mockSendOrderEmail.mockResolvedValue(undefined);
    mockCheckRateLimit.mockReset();

    mockCheckRateLimit.mockResolvedValue({
      allowed: true,
      limit: 5,
      remaining: 4,
      reset: Date.now() + 60_000,
    });
    mockCheckGlobalRateLimit.mockReset();
    mockCheckGlobalRateLimit.mockResolvedValue({
      allowed: true,
      limit: 30,
      remaining: 29,
      reset: Date.now() + 3_600_000,
    });
    ({ POST } = await import("@/app/api/orders/route"));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("rate limiting", () => {
    it("should check the rate limit before processing an order", async () => {
      await POST(createRequest(validOrder));

      expect(mockCheckRateLimit).toHaveBeenCalledTimes(1);
    });

    it("should return 429 when the rate limit is exceeded", async () => {
      mockCheckRateLimit.mockResolvedValue({
        allowed: false,
        limit: 5,
        remaining: 0,
        reset: Date.now() + 60_000,
      });

      const response = await POST(createRequest(validOrder));

      const body = await response.json();

      expect(response.status).toBe(429);
      expect(body.success).toBe(false);

      expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);

      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should return 503 when rate limiting is unavailable", async () => {
      jest.spyOn(console, "error").mockImplementation(() => {});

      mockCheckRateLimit.mockRejectedValue(new Error("Redis unavailable"));

      const response = await POST(createRequest(validOrder));

      expect(response.status).toBe(503);
      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });
  });

  describe("global rate limiting", () => {
    it("should check the global limit before sending an email", async () => {
      mockSendOrderEmail.mockImplementation(async () => {
        expect(mockCheckRateLimit).toHaveBeenCalledTimes(1);
        expect(mockCheckGlobalRateLimit).toHaveBeenCalledTimes(1);
      });
      const response = await POST(createRequest(validOrder));
      expect(response.status).toBe(200);
      expect(mockSendOrderEmail).toHaveBeenCalledTimes(1);
    });

    it("should return 429 when the global limit is exceeded", async () => {
      mockCheckGlobalRateLimit.mockResolvedValue({
        allowed: false,
        limit: 30,
        remaining: 0,
        reset: Date.now() + 3_600_000,
      });
      const response = await POST(createRequest(validOrder));
      expect(response.status).toBe(429);
      expect((await response.json()).success).toBe(false);
      expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should return 503 when the global limiter is unavailable", async () => {
      jest.spyOn(console, "error").mockImplementation(() => {});
      mockCheckGlobalRateLimit.mockRejectedValue(
        new Error("Redis unavailable"),
      );
      const response = await POST(createRequest(validOrder));
      expect(response.status).toBe(503);
      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should skip the global limiter when the client limit is exceeded", async () => {
      mockCheckRateLimit.mockResolvedValue({
        allowed: false,
        limit: 5,
        remaining: 0,
        reset: Date.now() + 60_000,
      });
      expect((await POST(createRequest(validOrder))).status).toBe(429);
      expect(mockCheckGlobalRateLimit).not.toHaveBeenCalled();
    });

    it("should skip the global limiter for invalid orders", async () => {
      expect(
        (await POST(createRequest({ ...validOrder, quantity: 0 }))).status,
      ).toBe(400);
      expect(mockCheckGlobalRateLimit).not.toHaveBeenCalled();
    });

    it("should skip the global limiter for honeypot submissions", async () => {
      expect(
        (await POST(createRequest({ ...validOrder, website: "spam" }))).status,
      ).toBe(200);
      expect(mockCheckGlobalRateLimit).not.toHaveBeenCalled();
      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should skip the global limiter for missing idempotency keys", async () => {
      expect((await POST(createRequest(validOrder, null))).status).toBe(400);
      expect(mockCheckGlobalRateLimit).not.toHaveBeenCalled();
    });

    it("should skip the global limiter for malformed JSON", async () => {
      const request = new Request("http://localhost:3000/api/orders", {
        method: "POST",
        body: "{invalid-json",
      });
      expect((await POST(request)).status).toBe(400);
      expect(mockCheckGlobalRateLimit).not.toHaveBeenCalled();
    });
  });

  describe("idempotency protection", () => {
    it("should reject a missing idempotency key", async () => {
      const response = await POST(createRequest(validOrder, null));

      expect(response.status).toBe(400);
      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should reject an invalid idempotency key", async () => {
      const response = await POST(createRequest(validOrder, "invalid-key"));

      expect(response.status).toBe(400);
      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should forward a valid idempotency key", async () => {
      const response = await POST(createRequest(validOrder));

      expect(response.status).toBe(200);

      expect(mockSendOrderEmail).toHaveBeenCalledWith(
        validOrder,
        TEST_IDEMPOTENCY_KEY,
      );
    });

    it("should forward the same key when an order is retried", async () => {
      await POST(createRequest(validOrder));
      await POST(createRequest(validOrder));

      expect(mockSendOrderEmail).toHaveBeenCalledTimes(2);

      expect(mockSendOrderEmail).toHaveBeenNthCalledWith(
        1,
        validOrder,
        TEST_IDEMPOTENCY_KEY,
      );

      expect(mockSendOrderEmail).toHaveBeenNthCalledWith(
        2,
        validOrder,
        TEST_IDEMPOTENCY_KEY,
      );
    });
  });

  describe("successful requests", () => {
    it("should return 200 for a valid order", async () => {
      const response = await POST(createRequest(validOrder));
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.message).toBe(
        "V kratkem vas bomo kontaktirali glede potrditve naročila.",
      );
    });

    it("should call the email service exactly once", async () => {
      await POST(createRequest(validOrder));

      expect(mockSendOrderEmail).toHaveBeenCalledTimes(1);
      expect(mockSendOrderEmail).toHaveBeenCalledWith(
        validOrder,
        TEST_IDEMPOTENCY_KEY,
      );
    });

    it("should pass normalized data to the email service", async () => {
      const response = await POST(
        createRequest({
          ...validOrder,
          customerName: "  Janez Novak  ",
          email: "  janez@example.com  ",
          notes: "  Dostava v petek.  ",
        }),
      );

      expect(response.status).toBe(200);

      expect(mockSendOrderEmail).toHaveBeenCalledWith(
        validOrder,
        TEST_IDEMPOTENCY_KEY,
      );
    });

    it("should apply defaults to missing optional fields", async () => {
      const response = await POST(
        createRequest({
          flavorId: validOrder.flavorId,
          customerName: validOrder.customerName,
          email: validOrder.email,
          quantity: validOrder.quantity,
        }),
      );

      expect(response.status).toBe(200);

      expect(mockSendOrderEmail).toHaveBeenCalledWith(
        {
          ...validOrder,
          companyName: "",
          notes: "",
        },
        TEST_IDEMPOTENCY_KEY,
      );
    });

    it.each([MIN_ORDER_QUANTITY, MAX_ORDER_QUANTITY])(
      "should accept a boundary quantity of %s litres",
      async (quantity) => {
        const response = await POST(
          createRequest({
            ...validOrder,
            quantity,
          }),
        );

        expect(response.status).toBe(200);

        expect(mockSendOrderEmail).toHaveBeenCalledWith(
          {
            ...validOrder,
            quantity,
          },
          TEST_IDEMPOTENCY_KEY,
        );
      },
    );

    it("should return a JSON response with UTF-8 encoding", async () => {
      const response = await POST(createRequest(validOrder));

      expect(response.headers.get("content-type")).toBe(
        "application/json; charset=utf-8",
      );
    });
  });

  describe("invalid JSON requests", () => {
    it("should return 400 for malformed JSON", async () => {
      const request = new Request("http://localhost:3000/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: "{invalid-json",
      });

      const response = await POST(request);
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.message).toBe("Neveljavna oblika zahtevka.");

      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should return 400 for an empty request body", async () => {
      const request = new Request("http://localhost:3000/api/orders", {
        method: "POST",
      });

      const response = await POST(request);

      expect(response.status).toBe(400);
      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });
  });

  describe("validation failures", () => {
    it.each([0, -1, MAX_ORDER_QUANTITY + 1, 2.5])(
      "should reject an invalid quantity of %s litres",
      async (quantity) => {
        const response = await POST(
          createRequest({
            ...validOrder,
            quantity,
          }),
        );

        const body = await response.json();

        expect(response.status).toBe(400);
        expect(body.success).toBe(false);

        expect(body.errors).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              field: "quantity",
            }),
          ]),
        );

        expect(mockSendOrderEmail).not.toHaveBeenCalled();
      },
    );

    it("should reject an unknown flavor", async () => {
      const response = await POST(
        createRequest({
          ...validOrder,
          flavorId: "unknown",
        }),
      );

      const body = await response.json();

      expect(response.status).toBe(400);

      expect(body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: "flavorId",
          }),
        ]),
      );

      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should reject an invalid email address", async () => {
      const response = await POST(
        createRequest({
          ...validOrder,
          email: "invalid-email",
        }),
      );

      const body = await response.json();

      expect(response.status).toBe(400);

      expect(body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: "email",
          }),
        ]),
      );

      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should reject an empty customer name", async () => {
      const response = await POST(
        createRequest({
          ...validOrder,
          customerName: "",
        }),
      );

      expect(response.status).toBe(400);
      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should reject an empty order object", async () => {
      const response = await POST(createRequest({}));
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.errors.length).toBeGreaterThan(0);

      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should reject a null request body", async () => {
      const response = await POST(createRequest(null));

      expect(response.status).toBe(400);
      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should reject unexpected properties", async () => {
      const response = await POST(
        createRequest({
          ...validOrder,
          unexpectedField: "unexpected value",
        }),
      );

      expect(response.status).toBe(400);
      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should return multiple validation errors", async () => {
      const response = await POST(
        createRequest({
          ...validOrder,
          flavorId: "unknown",
          customerName: "",
          email: "invalid-email",
          quantity: 51,
        }),
      );

      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.errors).toHaveLength(4);

      expect(body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: "flavorId" }),
          expect.objectContaining({ field: "customerName" }),
          expect.objectContaining({ field: "email" }),
          expect.objectContaining({ field: "quantity" }),
        ]),
      );

      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });
  });

  describe("email service failures", () => {
    it("should return 500 when email delivery fails", async () => {
      jest.spyOn(console, "error").mockImplementation(() => {});

      mockSendOrderEmail.mockRejectedValue(new Error("Email delivery failed"));

      const response = await POST(createRequest(validOrder));
      const body = await response.json();

      expect(response.status).toBe(500);
      expect(body.success).toBe(false);

      expect(body.message).toBe(
        "Povpraševanja trenutno ni bilo mogoče poslati. Prosimo, poskusite znova pozneje.",
      );

      expect(mockSendOrderEmail).toHaveBeenCalledTimes(1);
    });

    it("should not expose internal error details to the customer", async () => {
      jest.spyOn(console, "error").mockImplementation(() => {});

      const internalError = "Internal provider configuration error";

      mockSendOrderEmail.mockRejectedValue(new Error(internalError));

      const response = await POST(createRequest(validOrder));
      const body = await response.json();

      expect(response.status).toBe(500);

      expect(JSON.stringify(body)).not.toContain(internalError);
    });

    it("should handle non-Error exceptions", async () => {
      jest.spyOn(console, "error").mockImplementation(() => {});

      mockSendOrderEmail.mockRejectedValue("Unexpected failure");

      const response = await POST(createRequest(validOrder));
      const body = await response.json();

      expect(response.status).toBe(500);
      expect(body.success).toBe(false);
    });
  });
  describe("request size protection", () => {
    it("should return 413 for an oversized request body", async () => {
      const response = await POST(
        createRequest({
          ...validOrder,
          notes: "a".repeat(MAX_REQUEST_BODY_SIZE),
        }),
      );

      const body = await response.json();

      expect(response.status).toBe(413);
      expect(body.success).toBe(false);
      expect(body.message).toBe("Zahtevek je prevelik.");

      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should reject an oversized Content-Length header", async () => {
      const request = new Request("http://localhost:3000/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": String(MAX_REQUEST_BODY_SIZE + 1),
        },
        body: JSON.stringify(validOrder),
      });

      const response = await POST(request);

      expect(response.status).toBe(413);
      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should reject an oversized body with an understated Content-Length", async () => {
      const request = new Request("http://localhost:3000/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": "10",
        },
        body: JSON.stringify({
          ...validOrder,
          notes: "a".repeat(MAX_REQUEST_BODY_SIZE),
        }),
      });

      const response = await POST(request);

      expect(response.status).toBe(413);
      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });
  });

  describe("honeypot protection", () => {
    it("should accept an empty honeypot field", async () => {
      const response = await POST(
        createRequest({
          ...validOrder,
          website: "",
        }),
      );

      expect(response.status).toBe(200);

      expect(mockSendOrderEmail).toHaveBeenCalledTimes(1);

      expect(mockSendOrderEmail).toHaveBeenCalledWith(
        validOrder,
        TEST_IDEMPOTENCY_KEY,
      );
    });

    it.each(["https://example.com", " ", 123, null, {}, []])(
      "should silently discard a triggered honeypot: %p",
      async (website) => {
        const response = await POST(
          createRequest({
            ...validOrder,
            website,
          }),
        );

        const body = await response.json();

        expect(response.status).toBe(200);
        expect(body.success).toBe(true);

        expect(mockSendOrderEmail).not.toHaveBeenCalled();
      },
    );

    it("should still validate orders with an empty honeypot", async () => {
      const response = await POST(
        createRequest({
          ...validOrder,
          quantity: 0,
          website: "",
        }),
      );

      expect(response.status).toBe(400);
      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should still reject unexpected properties", async () => {
      const response = await POST(
        createRequest({
          ...validOrder,
          website: "",
          unexpectedField: "unexpected",
        }),
      );

      expect(response.status).toBe(400);
      expect(mockSendOrderEmail).not.toHaveBeenCalled();
    });

    it("should return the same response for accepted orders and detected spam", async () => {
      const acceptedResponse = await POST(createRequest(validOrder));

      const spamResponse = await POST(
        createRequest({
          ...validOrder,
          website: "spam",
        }),
      );

      expect(spamResponse.status).toBe(acceptedResponse.status);

      expect(await spamResponse.json()).toEqual(await acceptedResponse.json());

      expect(mockSendOrderEmail).toHaveBeenCalledTimes(1);
    });
  });

  describe("safe error logging", () => {
    it("should not log sensitive provider error details", async () => {
      const consoleSpy = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});

      mockSendOrderEmail.mockRejectedValue(
        new Error("Sensitive provider details: re_test_secret"),
      );

      const response = await POST(createRequest(validOrder));

      expect(response.status).toBe(500);

      expect(consoleSpy).toHaveBeenCalledTimes(1);

      expect(consoleSpy).toHaveBeenCalledWith(
        "[orders] Email delivery failed.",
      );

      expect(JSON.stringify(consoleSpy.mock.calls)).not.toContain(
        "re_test_secret",
      );
    });
  });
});
