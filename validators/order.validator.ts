import { z } from "zod";
import { flavors } from "@/data/flavors";
import {
  MIN_ORDER_QUANTITY,
  MAX_ORDER_QUANTITY,
} from "@/constants/order.constants";

export const orderSchema = z.strictObject({
  flavorId: z
    .string()
    .refine((id) => flavors.some((flavor) => flavor.id === id), {
      message: "Izbrani okus ne obstaja.",
    }),

  customerName: z
    .string()
    .trim()
    .min(1, "Ime in priimek sta obvezna.")
    .max(100, "Ime in priimek sta predolga."),

  companyName: z
    .string()
    .trim()
    .max(150, "Naziv podjetja je predolg.")
    .default(""),

  email: z
    .string()
    .trim()
    .max(254, "E-poštni naslov je predolg.")
    .pipe(z.email("Vnesite veljaven e-poštni naslov.")),

  quantity: z
    .number()
    .int("Količina mora biti celo število.")
    .min(
      MIN_ORDER_QUANTITY,
      `Najmanjša količina naročila je ${MIN_ORDER_QUANTITY} L.`,
    )
    .max(
      MAX_ORDER_QUANTITY,
      `Največja količina naročila je ${MAX_ORDER_QUANTITY} L.`,
    ),

  notes: z.string().trim().max(1000, "Opombe so predolge.").default(""),
});
