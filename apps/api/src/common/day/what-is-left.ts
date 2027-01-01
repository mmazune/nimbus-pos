import { Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { rightsHere } from '../auth/rights-here';
import { bestLevel } from '../auth/levels';
import { dayStartsAt, dayAfter } from './day-here';

type Db = Prisma.TransactionClient;
type Ctx = { organizationId: string; branchId: string };

const OPEN_BILL = ['NEW', 'SENT', 'IN_KITCHEN', 'READY', 'SERVED'] as const;

/**
 * T21A part 3: every kind of thing that can be left at the end of a night. The first five carry
 * money into the day and block every close but a forced one (T21A-D17); the rest are "to see":
 * the close by itself waits for them too (V3-66: nothing left on the list), the manager's close
 * turns each one left into a follow-up in his name.
 */
export type LeftKind =
  | 'OPEN_TABLE'
  | 'UNSENT_LINE'
  | 'TILL_NOT_COUNTED'
  | 'PAYMENT_PENDING'
  | 'REQUEST_ON_ITS_WAY'
  | 'ASK_WAITING'
  | 'ACTED_ALONE'
  | 'ON_SHIFT'
  | 'ON_THE_CLOCK'
  | 'PAPER_NOT_IN'
  | 'PAPER_NOT_CHECKED'
  | 'HOUSE_NOT_READ';

export const BLOCKING: LeftKind[] = [
  'OPEN_TABLE',
  'UNSENT_LINE',
  'TILL_NOT_COUNTED',
  'PAYMENT_PENDING',
  'REQUEST_ON_ITS_WAY',
];

export interface LeftLine {
  kind: LeftKind;
  /** It carries money into the day: only a forced close leaves it. */
  blocks: boolean;
  subjectType: string;
  subjectId: string;
  summary: string;
  /** Who it waits on. */
  personId: string | null;
  person: string | null;
  /** Where it is answered. */
  page: string;
  waysOut: string[];
  since: string;
}

/**
 * T21A part 3 (T21A-D4): the one list of what is left, for the close and for T19's "open tonight".
 * With a day, only what belongs to that day (by its own stamp, or by the clock before the day's
 * cut-off for rows written before T21A); without one, everything open in the branch now.
 */
export async function whatIsLeft(
  db: Db,
  ctx: Ctx,
  w: { day: string | null; endsHour: number },
): Promise<LeftLine[]> {
  const B = ctx.branchId;
  const end = w.day ? dayStartsAt(dayAfter(w.day), w.endsHour) : null;
  const byDay = (stamp: string, clockField: string) =>
    w.day && end
      ? {
          OR: [{ [stamp]: { lte: w.day } }, { [stamp]: null, [clockField]: { lt: end } }],
        }
      : {};
  // A row with no day of its own (an ask, a shift, a payment waiting) belongs to this night until
  // the next day opens (V3-66: the night runs past the hour until the last drawer is counted).
  const later = w.day
    ? await db.businessDay.findFirst({
        where: { branchId: B, day: { gt: w.day }, openedAt: { not: null } },
        orderBy: { day: 'asc' },
        select: { openedAt: true },
      })
    : null;
  const cut = later?.openedAt ?? null;
  const before = cut ? { createdAt: { lt: cut } } : {};

  const [bills, tills, pending, intents, goods, asks, alone, shifts, clocks] = await Promise.all([
    db.order.findMany({
      where: {
        branchId: B,
        orgId: ctx.organizationId,
        status: { in: [...OPEN_BILL] },
        mergedIntoOrderId: null,
        ...(w.day && end
          ? { OR: [{ tradingDay: { lte: w.day } }, { tradingDay: null, createdAt: { lt: end } }] }
          : {}),
      },
      include: {
        table: { select: { label: true } },
        items: { where: { sentAt: null, voidedAt: null }, select: { id: true, createdAt: true } },
      },
      orderBy: { createdAt: 'asc' },
    }),
    db.tillSession.findMany({
      where: {
        branchId: B,
        ...byDay('businessDay', 'openedAt'),
        AND: [
          {
            OR: [
              { status: 'OPEN' },
              { status: 'RECONCILED', varianceSignOffRequired: true, varianceSignedOffAt: null },
            ],
          },
        ],
      },
      orderBy: { openedAt: 'asc' },
    }),
    db.payment.findMany({
      where: {
        branchId: B,
        status: 'PENDING',
        ...(w.day
          ? {
              OR: [
                { tradingDay: { lte: w.day } },
                { tradingDay: null, order: { tradingDay: { lte: w.day } } },
              ],
            }
          : {}),
      },
    }),
    db.paymentIntent.findMany({
      where: { branchId: B, status: { in: ['PENDING', 'REQUIRES_ACTION'] }, ...before },
    }),
    db.storeRequest.findMany({ where: { branchId: B, status: 'ISSUED', ...before } }),
    db.approvalRequest.findMany({
      where: { branchId: B, status: 'PENDING', ...(cut ? { requestedAt: { lt: cut } } : {}) },
      orderBy: { requestedAt: 'asc' },
      take: 500,
    }),
    db.approvalRequest.findMany({
      where: {
        branchId: B,
        actedAlone: true,
        checkedAt: null,
        ...(cut ? { requestedAt: { lt: cut } } : {}),
      },
      orderBy: { decidedAt: 'asc' },
      take: 500,
    }),
    db.shift.findMany({
      where: { branchId: B, status: 'OPEN', ...(cut ? { openedAt: { lt: cut } } : {}) },
      orderBy: { openedAt: 'asc' },
    }),
    // T16B part 0a: somebody still clocked in from that night (to see; it never holds the day).
    db.attendanceRecord.findMany({
      where: {
        branchId: B,
        clockInAt: { not: null, ...(cut ? { lt: cut } : {}) },
        clockOutAt: null,
        ...(w.day ? { OR: [{ businessDay: w.day }, { businessDay: null }] } : {}),
      },
      select: { id: true, userId: true, clockInAt: true },
      orderBy: { clockInAt: 'asc' },
    }),
  ]);

  const ids = new Set<string>();
  for (const c of clocks) if (c.userId) ids.add(c.userId);
  for (const b of bills) ids.add(b.userId);
  for (const t of tills) ids.add(t.operatorUserId);
  for (const r of [...asks, ...alone]) ids.add(r.requestedById);
  for (const g of goods) if (g.issuedById) ids.add(g.issuedById);
  for (const s of shifts) ids.add(s.openedById);
  for (const p of pending) if (p.enteredById) ids.add(p.enteredById);

  const out: LeftLine[] = [];
  const P = (id: string | null) => ({ personId: id, person: null as string | null });

  for (const o of bills) {
    const carried = (o.metadata as { carriedOver?: { fromDay?: string } } | null)?.carriedOver;
    // A carry made on or after this day covers it (a bill carried this morning, after the hour
    // turned, still lets yesterday close).
    if (w.day && carried?.fromDay && carried.fromDay >= w.day) continue;
    out.push({
      kind: 'OPEN_TABLE',
      blocks: true,
      subjectType: 'Order',
      subjectId: o.id,
      summary: `${o.table ? `Table ${o.table.label}` : 'Takeaway'} ${o.orderNumber} is still open`,
      ...P(o.userId),
      page: `/waiter/orders/${o.id}`,
      waysOut: [
        'Take payment',
        'POST /api/pos/orders/:id/carry-over',
        'POST /api/days/:day/carry-all',
        'POST /api/pos/orders/:id/walk-out (manager)',
      ],
      since: o.createdAt.toISOString(),
    });
    for (const l of o.items) {
      out.push({
        kind: 'UNSENT_LINE',
        blocks: true,
        subjectType: 'OrderItem',
        subjectId: l.id,
        summary: `A line on ${o.orderNumber} was entered but never sent`,
        ...P(o.userId),
        page: `/waiter/orders/${o.id}`,
        waysOut: ['POST /api/pos/orders/:id/send', 'DELETE /api/pos/orders/:id/items/:itemId'],
        since: l.createdAt.toISOString(),
      });
    }
  }
  for (const t of tills) {
    out.push({
      kind: 'TILL_NOT_COUNTED',
      blocks: true,
      subjectType: 'TillSession',
      subjectId: t.id,
      summary:
        t.status === 'OPEN'
          ? `Till ${t.tillCode} has not been counted`
          : `Till ${t.tillCode} waits for its difference to be signed`,
      ...P(t.operatorUserId),
      page: `/cashier/till?till=${t.id}`,
      waysOut: ['POST /api/tills/:id/reconcile', 'Answer its request for approval'],
      since: t.openedAt.toISOString(),
    });
  }
  for (const p of pending) {
    out.push({
      kind: 'PAYMENT_PENDING',
      blocks: true,
      subjectType: 'Payment',
      subjectId: p.id,
      summary: `A ${p.method} payment of ${new Decimal(p.amount).toFixed(0)} is still pending`,
      ...P(p.enteredById ?? null),
      page: `/cashier/payments?payment=${p.id}`,
      waysOut: [
        'POST /api/payments/:id/confirm-pending (reference)',
        'POST /api/payments/:id/change-method',
      ],
      since: p.createdAt.toISOString(),
    });
  }
  for (const i of intents) {
    out.push({
      kind: 'PAYMENT_PENDING',
      blocks: true,
      subjectType: 'PaymentIntent',
      subjectId: i.id,
      summary: 'A mobile-money request to a guest is still waiting',
      ...P(null),
      page: `/cashier/payments?intent=${i.id}`,
      waysOut: ['Cancel it, or take the payment another way'],
      since: i.createdAt.toISOString(),
    });
  }
  for (const r of goods) {
    out.push({
      kind: 'REQUEST_ON_ITS_WAY',
      blocks: true,
      subjectType: 'StoreRequest',
      subjectId: r.id,
      summary: 'A store request was issued and is not received yet',
      ...P(r.issuedById ?? null),
      page: `/store/receive?request=${r.id}`,
      waysOut: ['POST /api/store-requests/:id/receive', 'POST /api/store-requests/:id/not-arrived'],
      since: (r.issuedAt ?? r.createdAt).toISOString(),
    });
  }
  for (const r of alone) {
    out.push({
      kind: 'ACTED_ALONE',
      blocks: false,
      subjectType: 'ApprovalRequest',
      subjectId: r.id,
      summary: `Acted alone: ${r.summary}`,
      ...P(r.requestedById),
      page: `/owner/alerts?ask=${r.id}`,
      waysOut: ['POST /api/approval-requests/:id/check'],
      since: (r.decidedAt ?? r.requestedAt).toISOString(),
    });
  }
  for (const r of asks) {
    out.push({
      kind: 'ASK_WAITING',
      blocks: false,
      subjectType: 'ApprovalRequest',
      subjectId: r.id,
      summary: r.summary,
      ...P(r.requestedById),
      page: `/supervisor/approvals?ask=${r.id}`,
      waysOut: ['POST /api/approval-requests/:id/decide', 'Withdraw it'],
      since: r.requestedAt.toISOString(),
    });
  }
  for (const s of shifts) {
    out.push({
      kind: 'ON_SHIFT',
      blocks: false,
      subjectType: 'Shift',
      subjectId: s.id,
      summary: 'Still on shift',
      ...P(s.openedById),
      page: `/supervisor/team?person=${s.openedById}`,
      waysOut: ['POST /api/shifts/:id/close'],
      since: s.openedAt.toISOString(),
    });
  }
  for (const c of clocks) {
    out.push({
      kind: 'ON_THE_CLOCK',
      blocks: false,
      subjectType: 'AttendanceRecord',
      subjectId: c.id,
      summary: 'Still clocked in',
      ...P(c.userId),
      page: `/supervisor/team?person=${c.userId ?? ''}`,
      waysOut: ['POST /api/hr/attendance/clock'],
      since: (c.clockInAt as Date).toISOString(),
    });
  }

  if (w.day && end) {
    await papersAndReads(db, ctx, w.day, end, cut, out, ids);
  }

  // Names, in one read.
  const users = ids.size
    ? await db.user.findMany({
        where: { id: { in: [...ids] } },
        select: { id: true, firstName: true, displayName: true },
      })
    : [];
  const name = new Map(users.map((u) => [u.id, u.displayName || u.firstName || null]));
  for (const l of out) l.person = l.personId ? (name.get(l.personId) ?? null) : null;
  return out;
}

/** The papers not handed in, the papers nobody has checked, the phones and the card not read. */
async function papersAndReads(
  db: Db,
  ctx: Ctx,
  day: string,
  end: Date,
  cut: Date | null,
  out: LeftLine[],
  ids: Set<string>,
) {
  const B = ctx.branchId;
  // The shifts of this night: opened from six hours before the day began until the next opening.
  const from = new Date(end.getTime() - 30 * 3600_000);
  const [papers, reads, countedTills, shiftsHeld, methods] = await Promise.all([
    db.handedIn.findMany({
      where: { branchId: B, businessDay: day, state: { not: 'DRAFT' } },
      select: {
        id: true,
        form: true,
        byUserId: true,
        state: true,
        toLevel: true,
        subjectId: true,
        previousId: true,
        sentAt: true,
      },
    }),
    db.houseRead.findMany({
      where: { branchId: B, businessDay: day, sentBackAt: null },
      select: { source: true },
    }),
    db.tillSession.findMany({
      where: {
        branchId: B,
        status: { in: ['RECONCILED', 'CLOSED'] },
        OR: [
          { businessDay: day },
          {
            businessDay: null,
            openedAt: { lt: end },
            closedAt: { gte: new Date(end.getTime() - 48 * 3600_000) },
          },
        ],
      },
      select: { id: true, tillCode: true, operatorUserId: true, closedAt: true },
    }),
    db.shift.findMany({
      where: {
        branchId: B,
        openedAt: { gte: from, ...(cut ? { lt: cut } : {}) },
      },
      select: { openedById: true },
    }),
    // register-exempt: which ways of paying took money this day, to know which reads are due: a
    // yes or no, never a figure on a page (T17-D31)
    db.$queryRaw<{ method: string }[]>`
      SELECT DISTINCT (CASE WHEN p.method::text = 'MOMO' THEN COALESCE(p.momo_network::text, 'MTN')
                            ELSE p.method::text END) AS method
        FROM payments p LEFT JOIN orders o ON o.id = p.order_id
       WHERE p.branch_id = ${B} AND p.status = 'COMPLETED'
         AND COALESCE(p.trading_day, o.trading_day) = ${day}`,
  ]);
  const live = papers.filter((p) => !papers.some((q) => q.previousId === p.id));
  // A drawer count for every till counted in this day.
  for (const t of countedTills) {
    if (!live.some((p) => p.form === 'DC' && p.subjectId === t.id)) {
      ids.add(t.operatorUserId);
      out.push({
        kind: 'PAPER_NOT_IN',
        blocks: false,
        subjectType: 'TillSession',
        subjectId: t.id,
        summary: `The drawer count of till ${t.tillCode} is not handed in`,
        personId: t.operatorUserId,
        person: null,
        page: `/cashier/till?till=${t.id}&paper=DC`,
        waysOut: ['POST /api/handed-in (form DC)'],
        since: (t.closedAt ?? end).toISOString(),
      });
    }
  }
  // A shift report from every supervisor who held a shift this day.
  const held = [...new Set(shiftsHeld.map((s) => s.openedById))];
  for (const u of held) {
    const r = await rightsHere(db, u, ctx, { noStandIn: true });
    const lv = bestLevel(r.jobRoles);
    if (lv !== 3) continue;
    if (!live.some((p) => p.form === 'SR' && p.byUserId === u)) {
      ids.add(u);
      out.push({
        kind: 'PAPER_NOT_IN',
        blocks: false,
        subjectType: 'User',
        subjectId: u,
        summary: 'The shift report is not handed in',
        personId: u,
        person: null,
        page: '/supervisor/handed-in?form=SR',
        waysOut: ['POST /api/handed-in (form SR)'],
        since: end.toISOString(),
      });
    }
  }
  for (const p of live) {
    if (p.state === 'SENT' || p.state === 'BACK') {
      ids.add(p.byUserId);
      out.push({
        kind: 'PAPER_NOT_CHECKED',
        blocks: false,
        subjectType: 'HandedIn',
        subjectId: p.id,
        summary:
          p.state === 'BACK'
            ? `A ${FORM_WORD[p.form]} was sent back and waits for its answer`
            : `A ${FORM_WORD[p.form]} waits to be checked by the ${p.toLevel.toLowerCase()}`,
        personId: p.state === 'BACK' ? p.byUserId : null,
        person: null,
        page: `/handed-in/${p.id}`,
        waysOut:
          p.state === 'BACK'
            ? ['POST /api/handed-in/:id/answer']
            : ['POST /api/handed-in/:id/accept', 'POST /api/handed-in/:id/send-back'],
        since: (p.sentAt ?? end).toISOString(),
      });
    }
  }
  const due = new Set<string>();
  for (const m of methods) {
    if (m.method === 'MTN') due.add('MTN');
    if (m.method === 'AIRTEL') due.add('AIRTEL');
    if (m.method === 'CARD') due.add('CARD');
  }
  for (const s of due) {
    if (!reads.some((r) => r.source === s)) {
      out.push({
        kind: 'HOUSE_NOT_READ',
        blocks: false,
        subjectType: 'HouseRead',
        subjectId: `${day}:${s}`,
        summary: `${SOURCE_WORD[s]} has not been read for the house`,
        personId: null,
        person: null,
        page: `/manager/overview/close?read=${s}`,
        waysOut: ['POST /api/days/:day/reads'],
        since: end.toISOString(),
      });
    }
  }
}

export const FORM_WORD: Record<string, string> = {
  DC: 'drawer count',
  SR: 'shift report',
  DR: 'day report',
  IN: 'incident report',
};

export const SOURCE_WORD: Record<string, string> = {
  MTN: 'MTN Mobile Money',
  AIRTEL: 'Airtel Money',
  CARD: 'The card machine',
};
