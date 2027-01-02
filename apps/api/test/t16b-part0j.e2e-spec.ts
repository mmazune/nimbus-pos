// T16B part 0j: the demo loader never opens a bill before today's cut-off (T21A-D32). At the base
// the loader placed every moment at `now - minutes`, so loaded between 05:00 and 09:40 the oldest
// bills fell on the night before and the voids browser test failed.
import { demoMoment } from '../../../packages/db/demo-venue/moments';

const K = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+03:00`);

describe("0j: the demo venue's bills never fall before today's cut-off", () => {
  it('loaded at 05:30, a bill of 280 minutes back still stands after 05:00, in the same order', () => {
    const now = K('2027-01-01', '05:30').getTime();
    const a = demoMoment(now, 280, 5, 330);
    const b = demoMoment(now, 236, 5, 330);
    const cut = K('2027-01-01', '05:00').getTime();
    expect(a.getTime()).toBeGreaterThan(cut);
    expect(a.getTime()).toBeLessThan(b.getTime());
    expect(demoMoment(now, 0, 5, 330).getTime()).toBe(now);
  });
  it('at noon, nothing moves', () => {
    const noon = K('2027-01-01', '12:00').getTime();
    expect(demoMoment(noon, 280, 5, 330).getTime()).toBe(noon - 280 * 60_000);
  });
  it('at 02:00 (the night before the cut-off), nothing moves: the night is still the day before', () => {
    const night = K('2027-01-01', '02:00').getTime();
    expect(demoMoment(night, 280, 5, 330).getTime()).toBe(night - 280 * 60_000);
  });
});
