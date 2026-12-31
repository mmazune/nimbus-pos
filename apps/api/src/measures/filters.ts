import { BadRequestException } from '@nestjs/common';

/**
 * T17 part 4: the five filters every measure takes, the same for `figureOf` and `rowsFor`
 * (02 §2): days, branch, section, person, hour. Days are business days (OM-1), `YYYY-MM-DD`,
 * both ends in. `upToMinute` cuts each day at a clock time (OM-5, "to 21:42"): minutes after the
 * day's start at the cut-off hour.
 */
export interface MeasureFilters {
  from: string;
  to: string;
  branchIds: string[];
  sectionId?: string | null;
  personId?: string | null;
  hour?: number | null;
  upToMinute?: number | null;
}

export type FilterDim = 'section' | 'person' | 'hour';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function dayAdd(day: string, n: number): string {
  const t = Date.parse(`${day}T00:00:00Z`) + n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to && out.length < 1000; d = dayAdd(d, 1)) out.push(d);
  return out;
}

export function weekdayOf(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay();
}

/** Reads the filters from a query string; the branch defaults to the caller's branch. */
export function filtersFrom(
  q: Record<string, unknown>,
  defaults: { branchId: string; today: string },
): MeasureFilters {
  const s = (k: string) =>
    typeof q[k] === 'string' && (q[k] as string).trim() ? (q[k] as string).trim() : null;
  const from = s('from') ?? s('day') ?? defaults.today;
  const to = s('to') ?? s('day') ?? from;
  if (!DAY.test(from) || !DAY.test(to))
    throw new BadRequestException('Days are written YYYY-MM-DD');
  if (to < from) throw new BadRequestException('The last day comes before the first');
  if (daysBetween(from, to).length > 400) throw new BadRequestException('At most 400 days at once');
  const hour = s('hour');
  if (hour != null && !/^([01]?\d|2[0-3])$/.test(hour))
    throw new BadRequestException('An hour is 0 to 23');
  const upTo = s('upToMinute');
  if (upTo != null && !/^\d{1,4}$/.test(upTo))
    throw new BadRequestException('upToMinute is minutes after the day starts');
  return {
    from,
    to,
    branchIds: [defaults.branchId],
    sectionId: s('section') ?? s('sectionId'),
    personId: s('person') ?? s('personId'),
    hour: hour == null ? null : Number(hour),
    upToMinute: upTo == null ? null : Number(upTo),
  };
}

/** The filters a source cannot answer, named, so the answer says so instead of guessing. */
export function unsupported(f: MeasureFilters, dims: FilterDim[]): FilterDim[] {
  const out: FilterDim[] = [];
  if (f.sectionId && !dims.includes('section')) out.push('section');
  if (f.personId && !dims.includes('person')) out.push('person');
  if (f.hour != null && !dims.includes('hour')) out.push('hour');
  return out;
}
