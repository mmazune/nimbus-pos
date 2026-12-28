/**
 * T15 phase 1 (d) — a branch's own calendar day, in its own time zone (Africa/Kampala for every
 * venue so far), never the server's and never UTC by accident.
 *
 * A guest books "today at 01:30": in Kampala that is 22:30 UTC the evening before. Day edges
 * taken in UTC put that booking on yesterday's list. These helpers take the day edges, the day a
 * moment falls on, and a wall-clock time typed without an offset, all in the branch's zone.
 *
 * Intl only (no new dependency). The zone is the branch's `timezone`; a value that is not a real
 * IANA zone falls back to Africa/Kampala, the zone of every venue this product serves.
 */
export const DEFAULT_VENUE_ZONE = 'Africa/Kampala';

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
/** A date and time with no `Z` and no `+hh:mm` / `-hh:mm`: a wall-clock time. */
const WALL_CLOCK = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/;

export function resolveZone(zone: string | null | undefined): string {
  if (!zone) return DEFAULT_VENUE_ZONE;
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: zone });
    return zone;
  } catch {
    return DEFAULT_VENUE_ZONE;
  }
}

/** Minutes the zone is ahead of UTC at that instant (Kampala: 180). */
export function zoneOffsetMinutes(zone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(at);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second'));
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60000);
}

/** The instant a wall-clock time in the zone happens. */
function wallClockToInstant(
  zone: string,
  y: number,
  mo: number,
  d: number,
  h = 0,
  mi = 0,
  s = 0,
  ms = 0,
) {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s, ms);
  let at = guess - zoneOffsetMinutes(zone, new Date(guess)) * 60000;
  // Once more, for a zone whose offset changes between the guess and the answer.
  at = guess - zoneOffsetMinutes(zone, new Date(at)) * 60000;
  return new Date(at);
}

/** The calendar day (YYYY-MM-DD) a moment falls on in the zone. */
export function localDayOf(at: Date, zone: string): string {
  return new Date(at.getTime() + zoneOffsetMinutes(zone, at) * 60000).toISOString().slice(0, 10);
}

/**
 * The first and last millisecond of a calendar day in the zone. `day` is YYYY-MM-DD; a full
 * date-time is first turned into the day it falls on there.
 */
export function localDayRange(day: string, zone: string): { gte: Date; lte: Date } {
  const m = DATE_ONLY.exec(day) ?? DATE_ONLY.exec(localDayOf(parseBranchDateTime(day, zone), zone));
  if (!m) throw new RangeError(`Not a day: ${day}`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const gte = wallClockToInstant(zone, y, mo, d);
  const next = new Date(Date.UTC(y, mo - 1, d + 1));
  const end = wallClockToInstant(
    zone,
    next.getUTCFullYear(),
    next.getUTCMonth() + 1,
    next.getUTCDate(),
  );
  return { gte, lte: new Date(end.getTime() - 1) };
}

/**
 * J1 (T14 asked): the business day `day` (YYYY-MM-DD) at the branch: from `endsHour` that
 * morning to just before `endsHour` the next morning (05:00 to 04:59:59.999 when the day ends
 * at 5). A booking at 01:30 belongs to the night before.
 */
export function businessDayRange(
  day: string,
  zone: string,
  endsHour: number,
): { gte: Date; lte: Date } {
  const m =
    DATE_ONLY.exec(day) ??
    DATE_ONLY.exec(businessDayAt(parseBranchDateTime(day, zone), zone, endsHour));
  if (!m) throw new RangeError(`Not a day: ${day}`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const gte = wallClockToInstant(zone, y, mo, d, endsHour);
  const next = new Date(Date.UTC(y, mo - 1, d + 1));
  const end = wallClockToInstant(
    zone,
    next.getUTCFullYear(),
    next.getUTCMonth() + 1,
    next.getUTCDate(),
    endsHour,
  );
  return { gte, lte: new Date(end.getTime() - 1) };
}

/** J1: the business day (YYYY-MM-DD) a moment belongs to at the branch, the day ending at `endsHour`. */
export function businessDayAt(at: Date, zone: string, endsHour: number): string {
  return localDayOf(new Date(at.getTime() - endsHour * 3600_000), zone);
}

/**
 * A date-time from a request. With an offset (`Z`, `+03:00`) it is that instant. Without one it
 * is a wall-clock time at the branch, never the server's local time.
 */
export function parseBranchDateTime(value: string, zone: string): Date {
  const m = WALL_CLOCK.exec(value.trim());
  if (!m) return new Date(value);
  const ms = m[7] ? Number(m[7].slice(0, 3).padEnd(3, '0')) : 0;
  return wallClockToInstant(
    zone,
    Number(m[1]),
    Number(m[2]),
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    Number(m[6] ?? 0),
    ms,
  );
}
