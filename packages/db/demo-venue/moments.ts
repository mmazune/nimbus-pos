/**
 * T16B part 0j (T21A-D32): the demo venue's moments never fall before today's cut-off.
 *
 * The loader places the evening at `now - minutes`. Loaded between the cut-off (05:00 in
 * Kampala) and `span` minutes after it, the oldest bills fell on the night before, in a day the
 * house had already left behind. Then the moments of the last `span` minutes are pressed into the
 * time since the cut-off, in the same order, so every one of them stands on today. Outside that
 * window (in the day, or in the night before the cut-off, which still is the day before) nothing
 * moves. Moments older than `span` (a booking made days ago) are left as they are.
 */
const KAMPALA_MS = 3 * 3_600_000;
const MARGIN_MS = 60_000;

/** Today's cut-off moment, in Kampala, for the clock `now`. */
export function cutOffOf(now: number, endsHour: number): number {
  const local = new Date(now + KAMPALA_MS);
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  return midnight - KAMPALA_MS + endsHour * 3_600_000;
}

export function demoMoment(now: number, minutesBack: number, endsHour: number, spanMinutes: number): Date {
  const plain = new Date(now - minutesBack * 60_000);
  if (minutesBack <= 0 || minutesBack > spanMinutes) return plain;
  const cut = cutOffOf(now, endsHour);
  if (now < cut || now - spanMinutes * 60_000 >= cut) return plain;
  const room = Math.max(0, now - cut - MARGIN_MS);
  return new Date(now - Math.floor((minutesBack / spanMinutes) * room));
}

/** `minutes` after `at`, never after `now` (a bill pressed close to now is not paid in the future). */
export function laterBy(at: Date, minutes: number, now: number): Date {
  return new Date(Math.min(at.getTime() + minutes * 60_000, now));
}
