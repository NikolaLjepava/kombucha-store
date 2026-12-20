import { NextResponse } from "next/server";
import { orderSchema } from "@/validators/order.validator";
import { sendOrderEmail } from "@/services/email.service";

import {
  parseJsonBody,
  RequestBodyTooLargeError,
} from "@/security/request-body";

import { isHoneypotTriggered } from "@/security/honeypot";
import { logOrderEmailFailure } from "@/security/safe-logger";

import { checkRateLimit, checkGlobalRateLimit } from "@/security/rate-limiter";

import { getClientIdentifier } from "@/security/client-ip";
import { getIdempotencyKey } from "@/security/idempotency";

const headers = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

const successMessage =
  "V kratkem vas bomo kontaktirali glede potrditve naročila.";

function createRateLimitResponse(reset: number) {
  const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));

  return NextResponse.json(
    {
      success: false,
      message: "Preveč zahtevkov. Prosimo, poskusite znova čez nekaj časa.",
    },
    {
      status: 429,
      headers: {
        ...headers,
        "Retry-After": String(retryAfter),
      },
    },
  );
}

function createRateLimitUnavailableResponse() {
  console.error("[orders] Rate limiting unavailable.");

  return NextResponse.json(
    {
      success: false,
      message:
        "Storitev trenutno ni na voljo. Prosimo, poskusite znova pozneje.",
    },
    { status: 503, headers },
  );
}

export async function POST(request: Request) {
  try {
    const identifier = getClientIdentifier(request);
    const rateLimit = await checkRateLimit(identifier);

    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit.reset);
    }
  } catch {
    return createRateLimitUnavailableResponse();
  }

  let body: unknown;

  try {
    body = await parseJsonBody(request);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      return NextResponse.json(
        {
          success: false,
          message: "Zahtevek je prevelik.",
        },
        { status: 413, headers },
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Neveljavna oblika zahtevka.",
      },
      { status: 400, headers },
    );
  }

  let orderBody = body;

  if (typeof body === "object" && body !== null && !Array.isArray(body)) {
    const { website, ...order } = body as Record<string, unknown>;

    if (isHoneypotTriggered(website)) {
      return NextResponse.json(
        {
          success: true,
          message: successMessage,
        },
        { status: 200, headers },
      );
    }

    orderBody = order;
  }

  const result = orderSchema.safeParse(orderBody);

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

  const idempotencyKey = getIdempotencyKey(request);

  if (!idempotencyKey) {
    return NextResponse.json(
      {
        success: false,
        message: "Neveljaven identifikator zahtevka.",
      },
      { status: 400, headers },
    );
  }

  try {
    const globalRateLimit = await checkGlobalRateLimit();

    if (!globalRateLimit.allowed) {
      return createRateLimitResponse(globalRateLimit.reset);
    }
  } catch {
    return createRateLimitUnavailableResponse();
  }

  try {
    await sendOrderEmail(result.data, idempotencyKey);

    return NextResponse.json(
      {
        success: true,
        message: successMessage,
      },
      { status: 200, headers },
    );
  } catch {
    logOrderEmailFailure();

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
