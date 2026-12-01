/**
 * Money as the API sends it: a decimal string ("1140000", "24000.50"). Shown as
 * "UGX 1,140,000". Sums go through whole cents as BigInt, never a float.
 */
export function toCents(value: string | number | null | undefined): bigint {
  if (value === null || value === undefined || value === "") return 0n;
  const s = String(value).trim();
  const neg = s.startsWith("-");
  const [whole, frac = ""] = (neg ? s.slice(1) : s).split(".");
  const cents = BigInt(whole || "0") * 100n + BigInt((frac + "00").slice(0, 2));
  return neg ? -cents : cents;
}

export function groupDigits(whole: string): string {
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * "1,140,000" — the bare figure (tiles that carry the currency in their label). Shillings have no
 * cents in use, so the figure is shown in whole shillings, rounded half up (T12); every sum is still
 * made in exact cents before it is shown.
 */
export function figure(cents: bigint): string {
  const neg = cents < 0n;
  const abs = neg ? -cents : cents;
  const shillings = (abs + 50n) / 100n;
  return `${neg && shillings > 0n ? "−" : ""}${groupDigits(shillings.toString())}`;
}

export function ugx(value: string | number | bigint | null | undefined, currency = "UGX"): string {
  const cents = typeof value === "bigint" ? value : toCents(value as string);
  return `${currency} ${figure(cents)}`;
}

/** Whole percent, rounded half up, of part over whole (both in cents). */
export function percent(part: bigint, whole: bigint): number | null {
  if (whole === 0n) return null;
  return Number((part * 1000n / whole + 5n) / 10n);
}
