import { z } from "zod";
import { flavors } from "@/data/flavors";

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
    .min(1, "Količina mora biti najmanj 1 liter.")
    .max(50, "Količina je previsoka."),

  notes: z.string().trim().max(1000, "Opombe so predolge.").default(""),
});
