# check:register seen red (2026-12-31T09:13Z)

## 0. clean copy
check:register: 5 page files, 21 lines exempt with a reason; 606 API files, 5 timers, 5 allowed with a reason
exit=0

## 1. a page adds up money (dashboards.service.ts)
exit=1
check:register: apps/api/src/modules/dashboards/dashboards.service.ts:582 adds up money outside the register (reduce-add): const planted = (xs: any[]) => xs.reduce((s, x) => s.add(x.amount), 0);

## 2. a working timer outside the clock (alerts/digest.service.ts)
exit=1
check:register: apps/api/src/modules/alerts/digest.service.ts:345 a working timer outside the clock: setInterval(() => undefined, 60000);
check:register: 5 page files, 21 lines exempt with a reason; 606 API files, 6 timers, 5 allowed with a reason

## 3. an allowed timer taken away leaves a stale allow entry (orders.service.ts)
exit=1
check:register: stale timer allow entry: apps/api/src/modules/orders/orders.service.ts (const timer = setTimeout()
