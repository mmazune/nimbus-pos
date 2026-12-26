import {
  localDayOf,
  localDayRange,
  parseBranchDateTime,
  resolveZone,
  zoneOffsetMinutes,
} from './branch-time';

// T15 phase 1 (d) — a branch's calendar day in its own zone, whatever zone the server runs in.
describe('branch-time (T15 phase 1 d)', () => {
  const K = 'Africa/Kampala';

  it('Kampala is three hours ahead of UTC', () => {
    expect(zoneOffsetMinutes(K, new Date('2026-12-26T12:00:00Z'))).toBe(180);
  });

  it("a moment at 01:30 Kampala (22:30 UTC the evening before) falls on Kampala's day", () => {
    expect(localDayOf(new Date('2026-12-26T22:30:00Z'), K)).toBe('2026-12-27');
    expect(localDayOf(new Date('2026-12-26T22:30:00Z'), 'UTC')).toBe('2026-12-26');
  });

  it("the day's edges are Kampala's midnights", () => {
    const r = localDayRange('2026-12-27', K);
    expect(r.gte.toISOString()).toBe('2026-12-26T21:00:00.000Z');
    expect(r.lte.toISOString()).toBe('2026-12-27T20:59:59.999Z');
  });

  it('a full date-time given as the day is turned into the day it falls on there', () => {
    const r = localDayRange('2026-12-26T22:30:00Z', K);
    expect(r.gte.toISOString()).toBe('2026-12-26T21:00:00.000Z');
  });

  it('a time without an offset is a time at the branch; with an offset it is that instant', () => {
    expect(parseBranchDateTime('2026-12-27T01:30', K).toISOString()).toBe(
      '2026-12-26T22:30:00.000Z',
    );
    expect(parseBranchDateTime('2026-12-27 01:30:15.5', K).toISOString()).toBe(
      '2026-12-26T22:30:15.500Z',
    );
    expect(parseBranchDateTime('2026-12-27T01:30:00Z', K).toISOString()).toBe(
      '2026-12-27T01:30:00.000Z',
    );
    expect(parseBranchDateTime('2026-12-27T01:30:00+03:00', K).toISOString()).toBe(
      '2026-12-26T22:30:00.000Z',
    );
  });

  it('a zone that is not real falls back to Kampala; a real one is kept', () => {
    expect(resolveZone('Not/AZone')).toBe(K);
    expect(resolveZone(null)).toBe(K);
    expect(resolveZone('UTC')).toBe('UTC');
    expect(resolveZone('Europe/London')).toBe('Europe/London');
  });

  it('a zone with summer time takes the right offset on each side of the change', () => {
    const r = localDayRange('2026-07-01', 'Europe/London');
    expect(r.gte.toISOString()).toBe('2026-06-30T23:00:00.000Z');
    const w = localDayRange('2026-12-01', 'Europe/London');
    expect(w.gte.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });

  it('a day given as a wall-clock date-time is the branch day it names, on any server', () => {
    // 23:30 on the 27th in Kampala is the 27th, never the 28th (a UTC server read it as 23:30Z).
    expect(localDayRange('2026-12-27T23:30', K).gte.toISOString()).toBe('2026-12-26T21:00:00.000Z');
  });

  it('more than three fraction digits are still a wall-clock time', () => {
    expect(parseBranchDateTime('2026-12-27T01:30:00.123456', K).toISOString()).toBe(
      '2026-12-26T22:30:00.123Z',
    );
  });
});
