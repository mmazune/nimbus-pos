import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type Ctx = { organizationId: string; branchId: string };
type Hours = { days?: number[]; from?: string; to?: string } | null;

/** Kampala keeps one clock all year (UTC+3). */
const KAMPALA_MS = 3 * 3600_000;
const DAY_WORD = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Monday = 1 … Sunday = 7, and "HH:MM", as the venue's clock reads them. */
export function localNow(now: Date) {
  const k = new Date(now.getTime() + KAMPALA_MS);
  const dow = ((k.getUTCDay() + 6) % 7) + 1;
  const hm = `${String(k.getUTCHours()).padStart(2, '0')}:${String(k.getUTCMinutes()).padStart(2, '0')}`;
  return { dow, hm };
}

/** Inside the hours? A span past midnight (22:00 to 02:00) counts for the day it began. */
export function insideHours(h: Hours, now: Date): boolean {
  if (!h || (!h.from && !h.to && !h.days?.length)) return true;
  const { dow, hm } = localNow(now);
  const from = h.from ?? '00:00';
  const to = h.to ?? '24:00';
  const overnight = to <= from;
  const inTime = overnight ? hm >= from || hm < to : hm >= from && hm < to;
  if (!inTime) return false;
  if (!h.days?.length) return true;
  const day = overnight && hm < to ? ((dow + 5) % 7) + 1 : dow;
  return h.days.includes(day);
}

export function hoursWords(h: Hours) {
  if (!h) return 'always';
  const days = h.days?.length ? h.days.map((d) => DAY_WORD[d]).join(', ') : 'every day';
  return `${days}, ${h.from ?? '00:00'} to ${h.to ?? '24:00'}`;
}

/**
 * T16B part 3 and 4: what cannot be sent now, with when it can. A dish outside its hours; food
 * while its station is closed for food; anything after last orders ended; alcohol outside the
 * venue's alcohol hours when that setting is on (off by default). The whole send is refused so
 * the waiter sees every line at once; nothing is half sent.
 */
export async function refuseOutOfHours(
  tx: Prisma.TransactionClient,
  ctx: Ctx,
  lines: { id: string; menuItemId: string }[],
  now: Date,
) {
  if (!lines.length) return;
  const items = await tx.menuItem.findMany({
    where: { id: { in: [...new Set(lines.map((l) => l.menuItemId))] } },
    select: {
      id: true,
      name: true,
      sellHours: true,
      isAlcohol: true,
      itemType: true,
      stationId: true,
      station: true,
    },
  });
  const stations = await tx.station.findMany({
    where: {
      branchId: ctx.branchId,
      OR: [{ foodClosedAt: { not: null } }, { lastOrdersEndAt: { not: null } }],
    },
  });
  const settings = await tx.orgSettings.findUnique({
    where: { orgId: ctx.organizationId },
    select: { alcoholHoursOn: true, alcoholHours: true },
  });
  const refused: { lineId: string; name: string; why: string; when: string }[] = [];
  for (const l of lines) {
    const it = items.find((i) => i.id === l.menuItemId);
    if (!it) continue;
    const h = it.sellHours as Hours;
    if (!insideHours(h, now)) {
      refused.push({
        lineId: l.id,
        name: it.name,
        why: 'OUTSIDE_HOURS',
        when: `Sold ${hoursWords(h)}`,
      });
      continue;
    }
    const st = stations.find((s) => (it.stationId ? s.id === it.stationId : s.code === it.station));
    if (st?.foodClosedAt && st.kind === 'FOOD') {
      refused.push({
        lineId: l.id,
        name: it.name,
        why: 'KITCHEN_CLOSED',
        when: `${st.name} is closed for food tonight`,
      });
      continue;
    }
    if (st?.lastOrdersEndAt && st.lastOrdersEndAt <= now) {
      refused.push({
        lineId: l.id,
        name: it.name,
        why: 'LAST_ORDERS_OVER',
        when: `Last orders at ${st.name} ended`,
      });
      continue;
    }
    if (
      settings?.alcoholHoursOn &&
      it.isAlcohol &&
      !insideHours(settings.alcoholHours as Hours, now)
    ) {
      refused.push({
        lineId: l.id,
        name: it.name,
        why: 'ALCOHOL_HOURS',
        when: `Alcohol is sold ${hoursWords(settings.alcoholHours as Hours)}`,
      });
    }
  }
  if (refused.length)
    throw new ConflictException({
      code: refused[0].why,
      message: refused.map((r) => `${r.name}: ${r.when}`).join('; '),
      lines: refused,
    });
}
