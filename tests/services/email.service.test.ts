import {
  describe,
  it,
  expect,
  jest,
  beforeEach,
  afterEach,
} from "@jest/globals";
import type { Resend } from "resend";
import type { OrderRequest } from "@/types/order";

const mockSend = jest.fn<Resend["emails"]["send"]>();

const MockResend = jest.fn<
  (apiKey: string) => {
    emails: {
      send: typeof mockSend;
    };
  }
>(() => ({
  emails: {
    send: mockSend,
  },
}));

jest.doMock("resend", () => ({
  __esModule: true,
  Resend: MockResend,
}));

describe("sendOrderEmail", () => {
  const originalEnv = process.env;

  let sendOrderEmail: typeof import("@/services/email.service").sendOrderEmail;

  const validOrder: OrderRequest = {
    flavorId: "ginger",
    customerName: "Janez Novak",
    companyName: "Kavarna Ljubljana",
    email: "janez@example.com",
    quantity: 20,
    notes: "Dostava v petek.",
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockSend.mockReset();

    process.env = {
      ...originalEnv,
      RESEND_API_KEY: "re_test_key",
      ORDER_EMAIL_FROM: "sender@example.com",
      ORDER_EMAIL_TO: "owner@example.com",
    };

    mockSend.mockResolvedValue({
      data: {
        id: "test-email-id",
      },
      error: null,
      headers: null,
    });

    ({ sendOrderEmail } = await import("@/services/email.service"));
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe("idempotent email delivery", () => {
    const key = "550e8400-e29b-41d4-a716-446655440000";

    it("should forward the idempotency key to Resend", async () => {
      await sendOrderEmail(validOrder, key);

      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          to: "owner@example.com",
          replyTo: validOrder.email,
        }),
        {
          idempotencyKey: `kombucha-order/${key}`,
        },
      );
    });

    it("should reuse the same provider key on retry", async () => {
      await sendOrderEmail(validOrder, key);
      await sendOrderEmail(validOrder, key);

      expect(mockSend.mock.calls[0][1]).toEqual(mockSend.mock.calls[1][1]);
    });
  });

  describe("successful email delivery", () => {
    it("should initialize Resend with the configured API key", async () => {
      await sendOrderEmail(validOrder);

      expect(MockResend).toHaveBeenCalledWith("re_test_key");
    });

    it("should send exactly one email", async () => {
      await sendOrderEmail(validOrder);

      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it("should use the configured sender and recipient", async () => {
      await sendOrderEmail(validOrder);

      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          from: "sender@example.com",
          to: "owner@example.com",
        }),
      );
    });

    it("should set the customer's email as reply-to", async () => {
      await sendOrderEmail(validOrder);

      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          replyTo: validOrder.email,
        }),
      );
    });

    it("should include the flavor name in the subject", async () => {
      await sendOrderEmail(validOrder);

      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: "Novo povpraševanje za kombučo – Ingver",
        }),
      );
    });

    it("should include all order and customer details", async () => {
      await sendOrderEmail(validOrder);

      const email = mockSend.mock.calls[0][0];

      expect(email.text).toContain("Okus: Ingver");
      expect(email.text).toContain("Količina: 20 L");
      expect(email.text).toContain("Janez Novak");
      expect(email.text).toContain("Kavarna Ljubljana");
      expect(email.text).toContain("janez@example.com");
      expect(email.text).toContain("Dostava v petek.");
    });

    it.each([
      ["original", "Original"],
      ["ginger", "Ingver"],
      ["raspberry", "Malina"],
      ["lemon", "Limona"],
    ])("should resolve flavor %s to %s", async (flavorId, flavorName) => {
      await sendOrderEmail({
        ...validOrder,
        flavorId,
      });

      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: `Novo povpraševanje za kombučo – ${flavorName}`,
        }),
      );
    });
  });

  describe("optional fields", () => {
    it("should use fallback text when company name is empty", async () => {
      await sendOrderEmail({
        ...validOrder,
        companyName: "",
      });

      const email = mockSend.mock.calls[0][0];

      expect(email.text).toContain("Podjetje ali lokal: Ni navedeno");
    });

    it("should use fallback text when notes are empty", async () => {
      await sendOrderEmail({
        ...validOrder,
        notes: "",
      });

      const email = mockSend.mock.calls[0][0];

      expect(email.text).toContain("Brez dodatnih opomb.");
    });
  });

  describe("configuration validation", () => {
    it.each(["RESEND_API_KEY", "ORDER_EMAIL_FROM", "ORDER_EMAIL_TO"])(
      "should reject missing configuration: %s",
      async (variable) => {
        delete process.env[variable];

        await expect(sendOrderEmail(validOrder)).rejects.toThrow(
          "Missing email service configuration.",
        );

        expect(MockResend).not.toHaveBeenCalled();
        expect(mockSend).not.toHaveBeenCalled();
      },
    );
  });

  describe("flavor validation", () => {
    it("should reject an unknown flavor", async () => {
      await expect(
        sendOrderEmail({
          ...validOrder,
          flavorId: "unknown",
        }),
      ).rejects.toThrow("Invalid flavor ID.");

      expect(mockSend).not.toHaveBeenCalled();
    });
  });

  describe("email delivery failures", () => {
    it("should throw when Resend returns an error", async () => {
      mockSend.mockResolvedValue({
        data: null,
        error: {
          name: "validation_error",
          message: "Invalid sender address.",
          statusCode: 422,
        },
        headers: null,
      });

      await expect(sendOrderEmail(validOrder)).rejects.toThrow(
        "Email delivery failed: validation_error",
      );
    });

    it("should propagate unexpected network errors", async () => {
      mockSend.mockRejectedValue(new Error("Network connection failed"));

      await expect(sendOrderEmail(validOrder)).rejects.toThrow(
        "Network connection failed",
      );
    });
  });
});
