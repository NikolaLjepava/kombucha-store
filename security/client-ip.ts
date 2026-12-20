import { isIP } from "node:net";

export function getClientIdentifier(request: Request): string {
  if (process.env.NODE_ENV !== "production") {
    return "local-development";
  }

  if (process.env.NETLIFY === "true") {
    const ip = request.headers.get("x-nf-client-connection-ip")?.trim();

    if (ip && isIP(ip)) {
      return ip;
    }
  }

  return "unknown-client";
}
