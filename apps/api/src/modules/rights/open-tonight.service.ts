import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma';
import { clock } from '../../common/clock';

type Ctx = { organizationId: string; branchId: string };

export interface OpenItem {
  kind: 'ACTED_ALONE' | 'ASK' | 'TILL' | 'BILL' | 'NOT_SENT' | 'GOODS' | 'ON_SHIFT';
  id: string;
  what: string;
  personId: string | null;
  person: string | null;
  page: string;
  since: string;
}

/**
 * T19 part 9: one list of what is open tonight, each with its person and its page. Lone acts not
 * yet checked come first (V3-62: "first on the owner's page"), then asks, tills, bills, lines not
 * sent, goods issued and not signed for, and the people on shift. It shows no amounts: the
 * pages behind each line show what the reader may see.
 */
@Injectable()
export class OpenTonightService {
  constructor(private readonly prisma: PrismaService) {}

  async list(ctx: Ctx) {
    const B = ctx.branchId;
    const [alone, asks, tills, bills, unsent, goods, shifts] = await Promise.all([
      this.prisma.approvalRequest.findMany({
        where: { branchId: B, actedAlone: true, checkedAt: null },
        orderBy: { decidedAt: 'asc' },
        take: 200,
      }),
      this.prisma.approvalRequest.findMany({
        where: { branchId: B, status: 'PENDING' },
        orderBy: { requestedAt: 'asc' },
        take: 200,
      }),
      this.prisma.tillSession.findMany({
        where: { branchId: B, status: 'OPEN' },
        orderBy: { openedAt: 'asc' },
        take: 200,
      }),
      this.prisma.order.findMany({
        where: { branchId: B, status: { notIn: ['CLOSED', 'VOIDED'] }, mergedIntoOrderId: null },
        select: { id: true, orderNumber: true, userId: true, createdAt: true, tableId: true },
        orderBy: { createdAt: 'asc' },
        take: 500,
      }),
      this.prisma.orderItem.groupBy({
        by: ['orderId'],
        where: {
          sentAt: null,
          voidedAt: null,
          order: { branchId: B, status: { notIn: ['CLOSED', 'VOIDED'] }, mergedIntoOrderId: null },
        },
        _count: { _all: true },
        _min: { createdAt: true },
      }),
      this.prisma.storeRequest.findMany({
        where: { branchId: B, status: 'ISSUED' },
        orderBy: { issuedAt: 'asc' },
        take: 200,
      }),
      this.prisma.shift.findMany({
        where: { branchId: B, status: 'OPEN' },
        orderBy: { openedAt: 'asc' },
        take: 200,
      }),
    ]);
    const billOwner = new Map(bills.map((b) => [b.id, b]));
    const ids = new Set<string>();
    for (const r of [...alone, ...asks]) ids.add(r.requestedById);
    for (const t of tills) ids.add(t.operatorUserId);
    for (const b of bills) ids.add(b.userId);
    for (const g of goods) if (g.issuedById) ids.add(g.issuedById);
    for (const s of shifts) ids.add(s.openedById);
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...ids] } },
      select: { id: true, firstName: true, displayName: true },
    });
    const name = new Map(users.map((u) => [u.id, u.displayName || u.firstName || null]));
    const p = (id: string | null) => ({ personId: id, person: id ? (name.get(id) ?? null) : null });
    const items: OpenItem[] = [
      ...alone.map((r) => ({
        kind: 'ACTED_ALONE' as const,
        id: r.id,
        what: `Acted alone: ${r.summary}`,
        ...p(r.requestedById),
        page: `/owner/alerts?ask=${r.id}`,
        since: (r.decidedAt ?? r.requestedAt).toISOString(),
      })),
      ...asks.map((r) => ({
        kind: 'ASK' as const,
        id: r.id,
        what: r.summary,
        ...p(r.requestedById),
        page: `/supervisor/approvals?ask=${r.id}`,
        since: r.requestedAt.toISOString(),
      })),
      ...tills.map((t) => ({
        kind: 'TILL' as const,
        id: t.id,
        what: `Till ${t.tillCode} open${(t.metadata as any)?.needsCheck ? ', taken over: not checked yet' : ''}`,
        ...p(t.operatorUserId),
        page: `/cashier/till?till=${t.id}`,
        since: t.openedAt.toISOString(),
      })),
      ...bills.map((b) => ({
        kind: 'BILL' as const,
        id: b.id,
        what: `Bill ${b.orderNumber} open`,
        ...p(b.userId),
        page: `/waiter/orders/${b.id}`,
        since: b.createdAt.toISOString(),
      })),
      ...unsent
        .filter((u) => billOwner.has(u.orderId))
        .map((u) => {
          const b = billOwner.get(u.orderId)!;
          return {
            kind: 'NOT_SENT' as const,
            id: u.orderId,
            what: `${u._count._all} lines not sent on ${b.orderNumber}`,
            ...p(b.userId),
            page: `/waiter/orders/${b.id}`,
            since: (u._min.createdAt ?? b.createdAt).toISOString(),
          };
        }),
      ...goods.map((g) => ({
        kind: 'GOODS' as const,
        id: g.id,
        what: 'Goods issued, not signed for',
        ...p(g.issuedById),
        page: `/store/receive?request=${g.id}`,
        since: (g.issuedAt ?? g.createdAt).toISOString(),
      })),
      ...shifts.map((s) => ({
        kind: 'ON_SHIFT' as const,
        id: s.id,
        what: 'On shift',
        ...p(s.openedById),
        page: `/supervisor/team?person=${s.openedById}`,
        since: s.openedAt.toISOString(),
      })),
    ];
    const count: Record<string, number> = {};
    for (const i of items) count[i.kind] = (count[i.kind] ?? 0) + 1;
    return { at: clock.now().toISOString(), count, items };
  }
}
