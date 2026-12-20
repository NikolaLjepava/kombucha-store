import { Resend } from "resend";
import { flavors } from "@/data/flavors";
import type { OrderRequest } from "@/types/order";

export async function sendOrderEmail(
  order: OrderRequest,
  idempotencyKey?: string,
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ORDER_EMAIL_FROM;
  const to = process.env.ORDER_EMAIL_TO;

  if (!apiKey || !from || !to) {
    throw new Error("Missing email service configuration.");
  }

  const resend = new Resend(apiKey);

  const flavor = flavors.find((item) => item.id === order.flavorId);

  if (!flavor) {
    throw new Error("Invalid flavor ID.");
  }

  const email = {
    from,
    to,
    replyTo: order.email,
    subject: `Novo povpraševanje za kombučo – ${flavor.name}`,
    text: [
      "Prejeli ste novo povpraševanje za kombučo.",
      "",
      "PODATKI O NAROČILU",
      `Okus: ${flavor.name}`,
      `Količina: ${order.quantity} L`,
      "",
      "PODATKI O STRANKI",
      `Ime in priimek: ${order.customerName}`,
      `Podjetje ali lokal: ${order.companyName || "Ni navedeno"}`,
      `E-poštni naslov: ${order.email}`,
      "",
      "DODATNE OPOMBE",
      order.notes || "Brez dodatnih opomb.",
      "",
      "Za potrditev naročila odgovorite na to sporočilo.",
    ].join("\n"),
  };

  const { error } = idempotencyKey
    ? await resend.emails.send(email, {
        idempotencyKey: `kombucha-order/${idempotencyKey}`,
      })
    : await resend.emails.send(email);

  if (error) {
    throw new Error(`Email delivery failed: ${error.name}`);
  }
}
