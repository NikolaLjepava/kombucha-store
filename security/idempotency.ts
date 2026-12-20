import { IDEMPOTENCY_HEADER } from "@/constants/security.constants";

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function getIdempotencyKey(request: Request): string | null {
  const value = request.headers.get(IDEMPOTENCY_HEADER);

  if (!value || !UUID_V4_PATTERN.test(value)) {
    return null;
  }

  return value.toLowerCase();
}
