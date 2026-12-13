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

const mockSendOrderEmail =
  jest.fn<typeof import("@/services/email.service").sendOrderEmail>();

jest.doMock("@/services/email.service", () => ({
  __esModule: true,
  sendOrderEmail: mockSendOrderEmail,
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

  function createRequest(body: unknown): Request {
    return new Request("http://localhost:3000/api/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  }

  beforeEach(async () => {
    jest.clearAllMocks();

    mockSendOrderEmail.mockReset();
    mockSendOrderEmail.mockResolvedValue(undefined);

    ({ POST } = await import("@/app/api/orders/route"));
  });

  afterEach(() => {
    jest.restoreAllMocks();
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
      expect(mockSendOrderEmail).toHaveBeenCalledWith(validOrder);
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

      expect(mockSendOrderEmail).toHaveBeenCalledWith(validOrder);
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

      expect(mockSendOrderEmail).toHaveBeenCalledWith({
        ...validOrder,
        companyName: "",
        notes: "",
      });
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

        expect(mockSendOrderEmail).toHaveBeenCalledWith({
          ...validOrder,
          quantity,
        });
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
});
