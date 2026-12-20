import { describe, it, expect, jest, afterEach } from "@jest/globals";
import { logOrderEmailFailure } from "@/security/safe-logger";

describe("logOrderEmailFailure", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("should log a generic operational error", () => {
    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    logOrderEmailFailure();

    expect(consoleSpy).toHaveBeenCalledTimes(1);

    expect(consoleSpy).toHaveBeenCalledWith("[orders] Email delivery failed.");
  });
});
