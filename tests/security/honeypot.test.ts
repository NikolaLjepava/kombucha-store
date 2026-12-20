import { describe, it, expect } from "@jest/globals";
import { isHoneypotTriggered } from "@/security/honeypot";

describe("isHoneypotTriggered", () => {
  it.each([undefined, ""])(
    "should accept an empty or missing honeypot: %p",
    (value) => {
      expect(isHoneypotTriggered(value)).toBe(false);
    },
  );

  it.each([
    "https://example.com",
    "spam",
    " ",
    0,
    123,
    true,
    false,
    null,
    {},
    [],
  ])("should detect an invalid honeypot value: %p", (value) => {
    expect(isHoneypotTriggered(value)).toBe(true);
  });
});
