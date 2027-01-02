// S0-D23: the widths a gallery part is made for. A terminal part (the waiter's till bar, the order
// head, the middle and wide sheets, the tile walls) stands on a screen of 1024 or more; the laptop
// frame on 800 or more; the kitchen wall (a television) on 1024 or more. A phone's tab bar and the bottom sheet stand on a
// phone or a tablet, up to 800. Outside its widths the probes write "n/a, not its screen", not a fault.
export const RANGE = [
  [/^(bar-(waiter|supervisor|storeKeeper|kitchen|cashier|states)|touch-header|order-header|sheet-middle|sheet-wide|wall-roomy|wall-compact)/, 1024, Infinity],
  [/^frame-manager-laptop/, 800, Infinity],
  [/^case-wall/, 1024, Infinity],
  [/^(tabbar-|sheet-bottom)/, 0, 800],
];
const range = (f) => (RANGE.find(([re]) => re.test(f)) || [null, 0, Infinity]);
export const from = (f) => range(f)[1];
/** The words for a part seen outside its widths, or "" when this width is its screen. */
export const notItsScreen = (f, w) => {
  const [, lo, hi] = range(f);
  if (w < lo) return `not its screen (from ${lo} wide)`;
  if (w > hi) return `not its screen (up to ${hi} wide)`;
  return "";
};
