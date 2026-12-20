import { describe, it, expect } from "@jest/globals";
import {
  parseJsonBody,
  RequestBodyTooLargeError,
  InvalidRequestBodyError,
} from "@/security/request-body";
import { MAX_REQUEST_BODY_SIZE } from "@/constants/security.constants";

describe("parseJsonBody", () => {
  function createRequest(
    body: string,
    headers: Record<string, string> = {},
  ): Request {
    return new Request("http://localhost:3000/api/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      body,
    });
  }

  describe("valid JSON requests", () => {
    it("should parse a valid JSON object", async () => {
      const body = {
        flavorId: "ginger",
        quantity: 20,
      };

      const result = await parseJsonBody(createRequest(JSON.stringify(body)));

      expect(result).toEqual(body);
    });

    it("should correctly decode Slovenian characters", async () => {
      const body = {
        customerName: "Žiga Černe",
        notes: "Želim svežo kombučo.",
      };

      const result = await parseJsonBody(createRequest(JSON.stringify(body)));

      expect(result).toEqual(body);
    });

    it("should correctly decode emoji characters", async () => {
      const body = {
        notes: "Limona 🍋",
      };

      const result = await parseJsonBody(createRequest(JSON.stringify(body)));

      expect(result).toEqual(body);
    });

    it("should accept valid JSON without a Content-Length header", async () => {
      const request = createRequest('{"quantity":20}');

      expect(request.headers.get("content-length")).toBeNull();

      await expect(parseJsonBody(request)).resolves.toEqual({
        quantity: 20,
      });
    });

    it("should parse valid JSON with an accurate Content-Length header", async () => {
      const body = '{"quantity":20}';

      const request = createRequest(body, {
        "Content-Length": String(new TextEncoder().encode(body).byteLength),
      });

      await expect(parseJsonBody(request)).resolves.toEqual({
        quantity: 20,
      });
    });

    it("should parse JSON null without performing business validation", async () => {
      await expect(parseJsonBody(createRequest("null"))).resolves.toBeNull();
    });
  });

  describe("request size restrictions", () => {
    it("should reject an oversized Content-Length header", async () => {
      const request = createRequest("{}", {
        "Content-Length": String(MAX_REQUEST_BODY_SIZE + 1),
      });

      await expect(parseJsonBody(request)).rejects.toThrow(
        RequestBodyTooLargeError,
      );

      expect(request.bodyUsed).toBe(false);
    });

    it("should reject an oversized body without Content-Length", async () => {
      const body = JSON.stringify({
        notes: "a".repeat(MAX_REQUEST_BODY_SIZE),
      });

      await expect(parseJsonBody(createRequest(body))).rejects.toThrow(
        RequestBodyTooLargeError,
      );
    });

    it("should reject an oversized body with an understated Content-Length", async () => {
      const body = JSON.stringify({
        notes: "a".repeat(MAX_REQUEST_BODY_SIZE),
      });

      const request = createRequest(body, {
        "Content-Length": "10",
      });

      await expect(parseJsonBody(request)).rejects.toThrow(
        RequestBodyTooLargeError,
      );
    });

    it("should accept a body exactly at the maximum size", async () => {
      const body = '"' + "a".repeat(MAX_REQUEST_BODY_SIZE - 2) + '"';

      expect(new TextEncoder().encode(body).byteLength).toBe(
        MAX_REQUEST_BODY_SIZE,
      );

      await expect(parseJsonBody(createRequest(body))).resolves.toBe(
        "a".repeat(MAX_REQUEST_BODY_SIZE - 2),
      );
    });

    it("should reject a body one byte above the maximum size", async () => {
      const body = '"' + "a".repeat(MAX_REQUEST_BODY_SIZE - 1) + '"';

      expect(new TextEncoder().encode(body).byteLength).toBe(
        MAX_REQUEST_BODY_SIZE + 1,
      );

      await expect(parseJsonBody(createRequest(body))).rejects.toThrow(
        RequestBodyTooLargeError,
      );
    });

    it("should measure UTF-8 bytes instead of string length", async () => {
      const body = JSON.stringify("č".repeat(10));

      expect(body.length).toBe(12);

      expect(new TextEncoder().encode(body).byteLength).toBe(22);

      await expect(parseJsonBody(createRequest(body), 20)).rejects.toThrow(
        RequestBodyTooLargeError,
      );
    });

    it("should support a custom maximum body size", async () => {
      await expect(parseJsonBody(createRequest("{}"), 2)).resolves.toEqual({});

      await expect(parseJsonBody(createRequest("{}"), 1)).rejects.toThrow(
        RequestBodyTooLargeError,
      );
    });
  });

  describe("streamed request bodies", () => {
    function createStreamRequest(stream: ReadableStream<Uint8Array>): Request {
      const options: RequestInit & {
        duplex: "half";
      } = {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: stream,
        duplex: "half",
      };

      return new Request("http://localhost:3000/api/orders", options);
    }

    it("should parse JSON received across multiple chunks", async () => {
      const encoder = new TextEncoder();

      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode('{"quantity":'));
          controller.enqueue(encoder.encode("20}"));
          controller.close();
        },
      });

      await expect(parseJsonBody(createStreamRequest(stream))).resolves.toEqual(
        {
          quantity: 20,
        },
      );
    });

    it("should decode a multibyte character split across chunks", async () => {
      const bytes = new TextEncoder().encode('"č"');

      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(bytes.slice(0, 2));
          controller.enqueue(bytes.slice(2));
          controller.close();
        },
      });

      await expect(parseJsonBody(createStreamRequest(stream))).resolves.toBe(
        "č",
      );
    });

    it("should enforce the cumulative size of multiple chunks", async () => {
      const encoder = new TextEncoder();

      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode('"abc'));
          controller.enqueue(encoder.encode('def"'));
          controller.close();
        },
      });

      await expect(
        parseJsonBody(createStreamRequest(stream), 6),
      ).rejects.toThrow(RequestBodyTooLargeError);
    });

    it("should cancel the stream when the size limit is exceeded", async () => {
      let cancelled = false;

      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array(20));
        },
        cancel() {
          cancelled = true;
        },
      });

      await expect(
        parseJsonBody(createStreamRequest(stream), 10),
      ).rejects.toThrow(RequestBodyTooLargeError);

      expect(cancelled).toBe(true);
    });

    it("should handle request stream failures", async () => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.error(new Error("Connection interrupted"));
        },
      });

      await expect(parseJsonBody(createStreamRequest(stream))).rejects.toThrow(
        InvalidRequestBodyError,
      );
    });

    it("should reject invalid UTF-8 sequences", async () => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array([0x22, 0xff, 0x22]));
          controller.close();
        },
      });

      await expect(parseJsonBody(createStreamRequest(stream))).rejects.toThrow(
        InvalidRequestBodyError,
      );
    });
  });

  describe("invalid request bodies", () => {
    it("should reject malformed JSON", async () => {
      await expect(
        parseJsonBody(createRequest("{invalid-json")),
      ).rejects.toThrow(InvalidRequestBodyError);
    });

    it("should reject an empty body", async () => {
      await expect(parseJsonBody(createRequest(""))).rejects.toThrow(
        InvalidRequestBodyError,
      );
    });

    it("should reject a whitespace-only body", async () => {
      await expect(parseJsonBody(createRequest("   "))).rejects.toThrow(
        InvalidRequestBodyError,
      );
    });

    it("should reject a request without a body", async () => {
      const request = new Request("http://localhost:3000/api/orders", {
        method: "POST",
      });

      await expect(parseJsonBody(request)).rejects.toThrow(
        InvalidRequestBodyError,
      );
    });
  });
});
