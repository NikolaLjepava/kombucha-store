import { NextResponse } from "next/server";
import { orderSchema } from "@/validators/order.validator";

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

  return NextResponse.json(
    {
      success: true,
      message: "Podatki so veljavni. Povpraševanje še ni bilo poslano.",
    },
    { status: 200, headers },
  );
}
