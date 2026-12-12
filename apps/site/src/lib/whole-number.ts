// The whole-number fields of the image tools: pixel sides, percents and target sizes.

/** A whole number from 1 to `max`, `null` when blank, undefined when it is anything else. */
export function readWhole(text: string, max: number): number | null | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  if (!/^\d+$/.test(trimmed)) return undefined;
  const value = Number(trimmed);
  return value >= 1 && value <= max ? value : undefined;
}

/** The error under a field, or undefined when the field is fine. */
export function wholeError(text: string, max: number): string | undefined {
  return readWhole(text, max) === undefined
    ? `Type a whole number from 1 to ${String(max)}.`
    : undefined;
}
