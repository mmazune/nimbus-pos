# check:register seen red (2026-12-31T09:43Z)

## 0. clean copy
check:register: 5 page files, 21 lines exempt with a reason; 21 other files that aggregate, 21 named with a reason; 606 API files, 6 timers, 6 allowed with a reason
exit=0

## 1. a page adds up money (dashboards.service.ts)
exit=1
check:register: apps/api/src/modules/dashboards/dashboards.service.ts:612 adds up money outside the register (reduce-add): const planted = (xs: any[]) => xs.reduce((s, x) => s.add(x.amount), 0);
  outside apps/api/src/common/money/bill.ts: the bill function: adds up one bill as it is written; the register reads what it wrote

## 2. a working timer outside the clock (alerts/digest.service.ts)
exit=1
check:register: apps/api/src/modules/alerts/digest.service.ts:345 a working timer outside the clock: setInterval(() => undefined, 60000);
check:register: 5 page files, 21 lines exempt with a reason; 21 other files that aggregate, 21 named with a reason; 606 API files, 7 timers, 6 allowed with a reason

## 3. an allowed timer taken away leaves a stale allow entry (orders.service.ts)
exit=1
check:register: stale timer allow entry: apps/api/src/modules/orders/orders.service.ts (const timer = setTimeout()

## 4. a new file outside the register adds up money for a page (modules/planted/planted.service.ts)
exit=1
check:register: apps/api/src/modules/planted/planted.service.ts:1 adds up money outside the register, in a file not named in OUTSIDE: export const q = (p: any) => p.payment.aggregate({ _sum: { amount: true } });

## 5. a stream that ticks (rxjs interval) in a new place (alerts/digest.service.ts)
exit=1
check:register: apps/api/src/modules/alerts/digest.service.ts:347 a working timer outside the clock: const tick = interval(60000);

## 6. a named outside file that no longer aggregates leaves a stale entry (events.service.ts)
exit=1
check:register: stale OUTSIDE entry: apps/api/src/modules/events/events.service.ts
