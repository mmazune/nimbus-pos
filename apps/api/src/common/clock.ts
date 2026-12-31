/**
 * T19: the one clock that rights, asks, limits and stand-ins read ("now"), so a test can move it
 * to 20:00, three minutes later, midnight and Sunday without sleeping. It is moved only in the
 * same process, by a test that holds this object; never by a header, a setting or the
 * environment. Outside a test it is the wall clock.
 */
class Clock {
  private source: (() => Date) | null = null;

  now(): Date {
    return this.source ? this.source() : new Date();
  }

  /** Tests only: read the clock from here until `reset()`. */
  set(source: () => Date) {
    this.source = source;
  }

  reset() {
    this.source = null;
  }
}

export const clock = new Clock();
