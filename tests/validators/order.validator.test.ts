import { orderSchema } from "@/validators/order.validator";
import {
  MIN_ORDER_QUANTITY,
  MAX_ORDER_QUANTITY,
} from "@/constants/order.constants";
import { describe, it, expect } from "@jest/globals";

describe("orderSchema", () => {
  const validOrder = {
    flavorId: "ginger",
    customerName: "Janez Novak",
    companyName: "Kavarna Ljubljana",
    email: "janez@example.com",
    quantity: 20,
    notes: "Dostava v petek.",
  };

  describe("valid orders", () => {
    it("should accept a valid order", () => {
      const result = orderSchema.safeParse(validOrder);

      expect(result.success).toBe(true);
    });

    it.each(["original", "ginger", "raspberry", "lemon"])(
      "should accept the %s flavor",
      (flavorId) => {
        const result = orderSchema.safeParse({
          ...validOrder,
          flavorId,
        });

        expect(result.success).toBe(true);
      },
    );
  });

  describe("quantity validation", () => {
    it.each([MIN_ORDER_QUANTITY, 20, MAX_ORDER_QUANTITY])(
      "should accept a quantity of %s litres",
      (quantity) => {
        const result = orderSchema.safeParse({
          ...validOrder,
          quantity,
        });

        expect(result.success).toBe(true);
      },
    );

    it.each([-1, 0, MAX_ORDER_QUANTITY + 1, 100, 2.5, "20", null])(
      "should reject an invalid quantity of %s",
      (quantity) => {
        const result = orderSchema.safeParse({
          ...validOrder,
          quantity,
        });

        expect(result.success).toBe(false);

        if (!result.success) {
          expect(result.error.issues).toEqual(
            expect.arrayContaining([
              expect.objectContaining({
                path: ["quantity"],
              }),
            ]),
          );
        }
      },
    );
  });

  describe("flavor validation", () => {
    it("should reject an unknown flavor", () => {
      const result = orderSchema.safeParse({
        ...validOrder,
        flavorId: "unknown",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("customer validation", () => {
    it.each(["", "   "])(
      "should reject an empty customer name",
      (customerName) => {
        const result = orderSchema.safeParse({
          ...validOrder,
          customerName,
        });

        expect(result.success).toBe(false);
      },
    );

    it("should reject an excessively long customer name", () => {
      const result = orderSchema.safeParse({
        ...validOrder,
        customerName: "a".repeat(101),
      });

      expect(result.success).toBe(false);
    });
  });

  describe("email validation", () => {
    it.each(["", "invalid-email", "janez@", "@example.com"])(
      "should reject an invalid email: %s",
      (email) => {
        const result = orderSchema.safeParse({
          ...validOrder,
          email,
        });

        expect(result.success).toBe(false);
      },
    );
  });

  describe("optional fields", () => {
    it("should accept an order without optional fields", () => {
      const result = orderSchema.safeParse({
        flavorId: validOrder.flavorId,
        customerName: validOrder.customerName,
        email: validOrder.email,
        quantity: validOrder.quantity,
      });

      expect(result.success).toBe(true);

      if (result.success) {
        expect(result.data.companyName).toBe("");
        expect(result.data.notes).toBe("");
      }
    });

    it("should reject an excessively long company name", () => {
      const result = orderSchema.safeParse({
        ...validOrder,
        companyName: "a".repeat(151),
      });

      expect(result.success).toBe(false);
    });

    it("should reject excessively long notes", () => {
      const result = orderSchema.safeParse({
        ...validOrder,
        notes: "a".repeat(1001),
      });

      expect(result.success).toBe(false);
    });
  });

  describe("normalization", () => {
    it("should trim whitespace from customer information", () => {
      const result = orderSchema.parse({
        ...validOrder,
        customerName: "  Janez Novak  ",
        companyName: "  Kavarna Ljubljana  ",
        email: "  janez@example.com  ",
        notes: "  Dostava v petek.  ",
      });

      expect(result.customerName).toBe("Janez Novak");
      expect(result.companyName).toBe("Kavarna Ljubljana");
      expect(result.email).toBe("janez@example.com");
      expect(result.notes).toBe("Dostava v petek.");
    });
  });

  describe("strict object validation", () => {
    it("should reject unexpected properties", () => {
      const result = orderSchema.safeParse({
        ...validOrder,
        unexpectedField: "unexpected value",
      });

      expect(result.success).toBe(false);
    });
  });
});
