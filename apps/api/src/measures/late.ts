/**
 * T17 part 4: "late" is one function. Before T17 it meant four things in four places: a kitchen
 * ticket in the table's state (tickets.service), the "late" column of the kitchen-times report
 * (report-book), the kitchen measure here, and a person clocking in after the shift's start and its
 * grace minutes (attendance). Each still has its own minutes allowed; the rule is the same: a thing
 * is late by the whole minutes it is past the minutes allowed, and late when that is above zero.
 * T16B gives each dish its own minutes; it passes them as `allowedMinutes`.
 */

/** Minutes a dish may take from Send to ready before it is late, until T16B gives each its own. */
export const KITCHEN_LATE_AFTER_MINUTES = 15;

/**
 * T16B part 4 (V3-44): the minutes a dish may take. A dish with its own usual minutes may take
 * those plus the venue's extra minutes (5 by default, or its station's own); a dish without any
 * keeps the 15 of before. The kitchen screen, the lane and the measures all ask this one function.
 */
export function allowedMinutesFor(
  usualMinutes: number | null | undefined,
  extraMinutes = 5,
): number {
  return usualMinutes != null && usualMinutes > 0
    ? usualMinutes + Math.max(0, extraMinutes)
    : KITCHEN_LATE_AFTER_MINUTES;
}

export function minutesLate(start: Date, end: Date, allowedMinutes: number): number {
  const took = Math.floor((end.getTime() - start.getTime()) / 60_000);
  return Math.max(0, took - allowedMinutes);
}

export function isLate(start: Date, end: Date, allowedMinutes: number): boolean {
  return minutesLate(start, end, allowedMinutes) > 0;
}
