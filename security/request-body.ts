import { MAX_REQUEST_BODY_SIZE } from "@/constants/security.constants";

export class RequestBodyTooLargeError extends Error {
  constructor() {
    super("Request body exceeds the maximum allowed size.");
    this.name = "RequestBodyTooLargeError";
  }
}

export class InvalidRequestBodyError extends Error {
  constructor() {
    super("Invalid JSON request body.");
    this.name = "InvalidRequestBodyError";
  }
}

export async function parseJsonBody(
  request: Request,
  maxSize: number = MAX_REQUEST_BODY_SIZE,
): Promise<unknown> {
  const contentLength = request.headers.get("content-length");

  if (contentLength !== null && Number(contentLength) > maxSize) {
    throw new RequestBodyTooLargeError();
  }

  if (!request.body) {
    throw new InvalidRequestBodyError();
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });

  let totalBytes = 0;
  let body = "";

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      totalBytes += value.byteLength;

      if (totalBytes > maxSize) {
        await reader.cancel().catch(() => undefined);

        throw new RequestBodyTooLargeError();
      }

      body += decoder.decode(value, { stream: true });
    }

    body += decoder.decode();

    return JSON.parse(body);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      throw error;
    }

    throw new InvalidRequestBodyError();
  } finally {
    reader.releaseLock();
  }
}
