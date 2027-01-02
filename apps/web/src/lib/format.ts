/**
 * S0 part 2: dates, hours and money have one function each. Every kit part calls these and nothing
 * else (check:ui fails on `Intl.` or `toLocale…` inside components/kit). Money is exact: it arrives
 * as the API's decimal string (or whole shillings as an integer or a bigint of cents) and is summed
 * in cents as BigInt, never a float (backoffice/money.ts). Time is Africa/Kampala, 24-hour.
 * The screens built before S0 keep their own formatters until S1 to S3 rebuild them (S0-D7).
 */
import { figure, toCents } from "@/lib/backoffice/money";
import { clock, dateLabel } from "@/lib/backoffice/time";

export type MoneyIn = string | number | bigint | null | undefined;

function cents(value: MoneyIn): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") {
    if (!Number.isInteger(value)) throw new Error("money(): a number must be whole shillings; pass the API's decimal string");
    return BigInt(value) * 100n;
  }
  return toCents(value);
}

/** "UGX 1,234,567,890": the full figure, for a total, a bill, anything signed or paid from (D23, D25). */
export function money(value: MoneyIn, currency = "UGX"): string {
  return `${currency} ${figure(cents(value))}`;
}

/** "1,234,567": the bare figure, where the currency stands in a column head or a label (D31). */
export function amount(value: MoneyIn): string {
  return figure(cents(value));
}

/** "182K", "12.4M", "1.2B": compact, for a table card, a tile or a dense grid (D24, D25). */
export function short(value: MoneyIn): string {
  const c = cents(value);
  const neg = c < 0n;
  const s = (neg ? -c : c + 50n) / 100n;
  const steps: [bigint, string][] = [[1_000_000_000n, "B"], [1_000_000n, "M"], [1_000n, "K"]];
  for (const [unit, mark] of steps) {
    if (s >= unit) {
      const tenths = (s * 10n + unit / 2n) / unit;
      const whole = tenths / 10n, rest = tenths % 10n;
      const text = whole >= 100n || rest === 0n ? `${(s + unit / 2n) / unit}` : `${whole}.${rest}`;
      return `${neg ? "−" : ""}${text}${mark}`;
    }
  }
  return `${neg ? "−" : ""}${s}`;
}

/** "20:12": the hour, 24-hour, in Kampala. */
export function hour(iso: string | Date | null | undefined): string {
  return clock(iso);
}

/** "26 Dec 2026": the day, with the month in words (D35). */
export function day(iso: string | Date | null | undefined): string {
  return dateLabel(iso);
}

/** "31 min", "1 h 5 min": how long, from whole minutes. */
export function minutes(n: number): string {
  const m = Math.max(0, Math.floor(n));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** "31m": how long, on a band or a ticket head where room is short. */
export function minutesShort(n: number): string {
  return `${Math.max(0, Math.floor(n))}m`;
}

/** "7 tables", "1 table": a count with its word; the word comes from the words file. */
export function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
