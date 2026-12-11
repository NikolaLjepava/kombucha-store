import { NextResponse } from "next/server";
import { orderSchema } from "@/validators/order.validator";
import { sendOrderEmail } from "@/services/email.service";

const headers = {
  "Content-Type": "application/json; charset=utf-8",
};

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Neveljavna oblika zahtevka.",
      },
      { status: 400, headers },
    );
  }

  const result = orderSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      {
        success: false,
        message: "Podatki v obrazcu niso veljavni.",
        errors: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400, headers },
    );
  }

  try {
    await sendOrderEmail(result.data);

    return NextResponse.json(
      {
        success: true,
        message:
          "Vaše povpraševanje je bilo uspešno oddano. V kratkem vas bomo kontaktirali glede potrditve naročila.",
      },
      { status: 200, headers },
    );
  } catch (error) {
    console.error(
      "Order email failed:",
      error instanceof Error ? error.message : "Unknown error",
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Povpraševanja trenutno ni bilo mogoče poslati. Prosimo, poskusite znova pozneje.",
      },
      { status: 500, headers },
    );
  }
}
