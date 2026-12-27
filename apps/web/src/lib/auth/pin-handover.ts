/**
 * J1 (T15 D11, section 6): the one-time PIN setup code goes from the manager's answer to the
 * person's Set-PIN step in this tab's memory, never on screen, in the address bar, in storage
 * or in a log. The manager presses "Open on this till" and hands the screen over; the code is
 * taken once and forgotten. A full reload drops it: the manager starts again (a new code).
 */
type HandOver = { code: string; who: string; at: number };

let held: HandOver | null = null;
const LIFE_MS = 15 * 60_000; // the API's own life for the code (T6/T15: 15 minutes)

export function handOverPinSetup(code: string, who: string) {
  held = { code, who, at: Date.now() };
}

export function takePinSetup(): { code: string; who: string } | null {
  const h = held;
  held = null;
  if (!h || Date.now() - h.at > LIFE_MS) return null;
  return { code: h.code, who: h.who };
}
