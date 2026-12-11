import type { z } from "zod";
import type { orderSchema } from "@/validators/order.validator";

export type OrderRequest = z.infer<typeof orderSchema>;

export interface OrderValidationError {
  field: string;
  message: string;
}

export type OrderResponse =
  | {
      success: true;
      message: string;
    }
  | {
      success: false;
      message: string;
      errors?: OrderValidationError[];
    };
