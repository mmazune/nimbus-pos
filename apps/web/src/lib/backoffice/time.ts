const TZ = "Africa/Kampala";

/** "19:42", in Kampala time. */
export function clock(iso: string | Date | null | undefined): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TZ }).format(new Date(iso));
}

/** "Tue 1 Dec". */
export function dayLabel(iso: string | Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: TZ }).format(new Date(iso));
}

/** "26 Nov 2026". */
export function dateLabel(iso: string | Date | null | undefined): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TZ }).format(new Date(iso));
}

/** "9 min", "1 h 5 min", from seconds. */
export function waited(seconds: number): string {
  const m = Math.max(0, Math.floor(seconds / 60));
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** Is this instant today in Kampala? */
export function isToday(iso: string | null | undefined): boolean {
  if (!iso) return false;
  return dateLabel(iso) === dateLabel(new Date());
}
