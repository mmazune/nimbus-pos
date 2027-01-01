// S0-D23: the widths a gallery part is made for. A terminal part (the waiter's till bar, the order
// head, the middle and wide sheets, the tile walls) stands on a screen of 1024 or more; the laptop
// frame on 800 or more. Below that the probes write "n/a, not its screen" instead of a fault.
export const RANGE = [
  [/^(bar-(waiter|supervisor|storeKeeper|kitchen|cashier|states)|touch-header|order-header|sheet-middle|sheet-wide|wall-roomy|wall-compact)/, 1024],
  [/^frame-manager-laptop/, 800],
];
export const from = (f) => (RANGE.find(([re]) => re.test(f)) || [null, 0])[1];
