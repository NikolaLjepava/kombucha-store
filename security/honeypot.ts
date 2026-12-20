export function isHoneypotTriggered(value: unknown): boolean {
  if (value === undefined) {
    return false;
  }

  return typeof value !== "string" || value.length > 0;
}
