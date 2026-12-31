import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { JobsService } from '../jobs/jobs.service';
import { MeasuresService } from '../../measures/measures.service';
import { Prisma, KpiScopeType, KpiMetricWindow } from '@prisma/client';

type Db = Prisma.TransactionClient | PrismaService;

@Injectable()
export class DashboardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly jobs: JobsService,
    private readonly measures: MeasuresService,
  ) {}

  /**
   * T17 part 2: today's KPI snapshot of each branch is kept by the clock (`kpi.snapshots`). It is
   * written in the run's own transaction (`c.tx`), so a server that lost the run's lease cannot
   * also write it (T17-D22).
   */
  onModuleInit() {
    this.jobs.register('kpi.snapshots', async (c) => {
      if (!c.run.orgId || !c.run.branchId) return { skipped: 'no venue' };
      const s = await this.refreshKpi(
        c.run.orgId,
        c.run.branchId,
        'BRANCH',
        'TODAY',
        null,
        {},
        c.tx,
      );
      return { snapshotId: s.id };
    });
  }

  // ── Helpers ──

  private todayRange(): { start: Date; end: Date } {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    return { start, end };
  }

  // ── Live Aggregation Helpers ──

  /**
   * MP0-10 — sales aggregation with a stated, order-preserving definition.
   *
   * The persisted money model is `Order.total = Order.subtotal + Order.tax -
   * Order.discount` (the POS write path in `OrdersService.recalcOrderTotals` is that
   * identity with `tax = 0`).
   * `subtotal` is therefore EX-tax and `total` is TAX-INCLUSIVE.
   *
   * Before this fix `grossSales` was `SUM(subtotal)` and `netSales` was `SUM(total)`, so
   * whenever tax exceeded discount the "net" figure was LARGER than the "gross" figure
   * (live: net 33,014,100 > gross 28,107,000). The labels were inverted, not the maths.
   *
   * The definition is now:
   *   grossSales    = SUM(order.total)               — billed to the guest, tax included
   *   netSales      = grossSales - SUM(order.tax)    — revenue excluding tax
   *   subtotalSales = SUM(order.subtotal)            — ex-tax, BEFORE discount (additive;
   *                                                    this is the value that used to be
   *                                                    published as `grossSales`)
   *
   * Invariant: `grossSales = netSales + taxTotal`, and tax is never negative, so
   * `grossSales >= netSales` always holds.
   */
  /**
   * T17 part 6: the business days of a window, by the venue's own cut-off hour (OM-1): today, or the
   * month so far. Before T17 the window was the server's calendar day from midnight.
   */
  private async days(orgId: string, window: 'TODAY' | 'MTD', day?: string) {
    const today = day ?? (await this.measures.today(orgId));
    return { from: window === 'MTD' ? `${today.slice(0, 8)}01` : today, to: today };
  }

  private async branchesOf(orgId: string, branchId: string | null) {
    if (branchId) return [branchId];
    const bs = await this.prisma.branch.findMany({
      where: { organizationId: orgId },
      select: { id: true },
    });
    return bs.map((b) => b.id);
  }

  /**
   * T17 part 6: every money figure of the dashboards and the KPI snapshots comes from the register
   * (apps/api/src/measures), by business day, from the lines of closed bills (T17-D21):
   *   grossSales    = the lines' price VAT in, less refunds (`sales.charged`)
   *   netSales      = the same before VAT (`sales.net`); grossSales = netSales + taxTotal
   *   taxTotal      = their VAT less VAT given back (`tax.day`)
   *   subtotalSales = before VAT and before discounts (`sales.gross`)
   *   discountTotal = `loss.discounts`; refundsTotal = `loss.refunds`; payments `money.taken_*`
   *   orderCount    = closed bills (`sales.bills`); avgOrderValue = `sales.avg_bill`
   */
  private async figures(
    orgId: string,
    branchId: string | null,
    window: 'TODAY' | 'MTD',
    db: Db = this.prisma,
    day?: string,
  ) {
    const d = await this.days(orgId, window, day);
    const branchIds = await this.branchesOf(orgId, branchId);
    if (!branchIds.length) throw new Error('No branch');
    const v = await this.measures.values(
      { organizationId: orgId, branchId: branchIds[0] },
      [
        'sales.charged',
        'sales.net',
        'tax.day',
        'sales.gross',
        'loss.discounts',
        'loss.refunds',
        'sales.bills',
        'sales.avg_bill',
        'money.taken',
        'money.taken_cash',
        'money.taken_card',
        'money.taken_momo',
        'money.taken_ccm',
      ],
      { from: d.from, to: d.to, branchIds },
      { db },
    );
    const z = (x: Prisma.Decimal | null) => x ?? new Prisma.Decimal(0);
    return {
      days: d,
      sales: {
        grossSales: z(v['sales.charged']),
        netSales: z(v['sales.net']),
        taxTotal: z(v['tax.day']),
        discountTotal: z(v['loss.discounts']),
        subtotalSales: z(v['sales.gross']),
        orderCount: z(v['sales.bills']).toNumber(),
        avgOrderValue: z(v['sales.avg_bill']),
      },
      refundsTotal: z(v['loss.refunds']),
      paymentMix: {
        cash: z(v['money.taken_cash']),
        card: z(v['money.taken_card']),
        momo: z(v['money.taken_momo']),
      },
      paymentTotal: z(v['money.taken']),
      threeTotal: z(v['money.taken_ccm']),
    };
  }

  /**
   * MP0-09 — the ONE definition of an "open" order, shared by the count on
   * `/dash/manager`, `/dash/owner`, `/dash/today-summary`, `/stream/metrics` and by the
   * `/dash/open-orders` list. Previously the list rebuilt the same filter inline, so the
   * two could drift apart silently.
   */
  private openOrdersWhere(orgId: string, branchId: string | null) {
    const where: any = {
      orgId,
      status: { in: ['NEW', 'SENT', 'IN_KITCHEN', 'READY', 'SERVED'] },
    };
    if (branchId) where.branchId = branchId;
    return where;
  }

  /** Maximum rows `/dash/open-orders` returns. The list is a preview, not the count. */
  private readonly OPEN_ORDERS_PAGE_LIMIT = 50;

  private async countOpenOrders(orgId: string, branchId: string | null) {
    return this.prisma.order.count({ where: this.openOrdersWhere(orgId, branchId) });
  }

  private async countLowStock(orgId: string, branchId: string | null) {
    const where: any = {
      orgId,
      isActive: true,
      reorderLevel: { gt: 0 },
    };
    if (branchId) where.branchId = branchId;

    const items = await this.prisma.inventoryItem.findMany({
      where,
      select: {
        id: true,
        reorderLevel: true,
        stockBatches: {
          select: { remainingQty: true },
          where: { remainingQty: { gt: 0 } },
        },
      },
    });

    let count = 0;
    for (const item of items) {
      const totalQty = item.stockBatches.reduce(
        (sum, b) => sum.add(b.remainingQty),
        new Prisma.Decimal(0),
      );
      if (item.reorderLevel && totalQty.lessThanOrEqualTo(item.reorderLevel)) {
        count++;
      }
    }
    return count;
  }

  private async countAnomalies(orgId: string, branchId: string | null) {
    const openWhere: any = { orgId, status: 'OPEN' };
    if (branchId) openWhere.branchId = branchId;

    const highWhere: any = {
      orgId,
      status: 'OPEN',
      severity: { in: ['HIGH', 'CRITICAL'] },
    };
    if (branchId) highWhere.branchId = branchId;

    const [openCount, highCount] = await Promise.all([
      this.prisma.anomalyEvent.count({ where: openWhere }),
      this.prisma.anomalyEvent.count({ where: highWhere }),
    ]);

    return { openCount, highCount };
  }

  private async countReservationsToday(orgId: string, branchId: string | null) {
    const { start, end } = this.todayRange();
    const where: any = {
      orgId,
      reservationAt: { gte: start, lt: end },
      status: { in: ['PENDING', 'CONFIRMED', 'SEATED'] },
    };
    if (branchId) where.branchId = branchId;

    return this.prisma.reservation.count({ where });
  }

  private async countEventsToday(orgId: string, branchId: string | null) {
    const { start, end } = this.todayRange();
    const where: any = {
      orgId,
      startsAt: { lte: end },
      endsAt: { gte: start },
      status: { in: ['OPEN', 'PUBLISHED'] },
    };
    if (branchId) where.branchId = branchId;

    return this.prisma.event.count({ where });
  }

  // ── Today Summary (live aggregation) ──

  async getTodaySummary(orgId: string, branchId: string | null) {
    const [fig, openOrders, lowStock, anomalies] = await Promise.all([
      this.figures(orgId, branchId, 'TODAY'),
      this.countOpenOrders(orgId, branchId),
      this.countLowStock(orgId, branchId),
      this.countAnomalies(orgId, branchId),
    ]);
    const { sales, paymentMix, refundsTotal } = fig;
    const closedOrders = sales.orderCount;

    return {
      date: fig.days.to,
      // MP0-10: grossSales = SUM(order.total) (tax-inclusive, discount applied);
      // netSales = grossSales - taxTotal; subtotalSales is the additive ex-tax,
      // pre-discount figure that used to be published as `grossSales`.
      grossSales: sales.grossSales,
      netSales: sales.netSales,
      taxTotal: sales.taxTotal,
      discountTotal: sales.discountTotal,
      subtotalSales: sales.subtotalSales,
      refundsTotal,
      paymentMix: {
        cash: paymentMix.cash,
        card: paymentMix.card,
        momo: paymentMix.momo,
      },
      openOrders,
      closedOrders,
      avgOrderValue: sales.avgOrderValue,
      lowStockCount: lowStock,
      anomalyOpenCount: anomalies.openCount,
      anomalyHighCount: anomalies.highCount,
      calculatedAt: new Date().toISOString(),
    };
  }

  // ── Owner Dashboard ──

  async getOwnerDashboard(orgId: string, branchId: string | null, day?: string) {
    const [today, mtd, openOrders, lowStock, anomalies, reservationsToday, eventsToday] =
      await Promise.all([
        this.figures(orgId, branchId, 'TODAY', this.prisma, day),
        this.figures(orgId, branchId, 'MTD', this.prisma, day),
        this.countOpenOrders(orgId, branchId),
        this.countLowStock(orgId, branchId),
        this.countAnomalies(orgId, branchId),
        this.countReservationsToday(orgId, branchId),
        this.countEventsToday(orgId, branchId),
      ]);
    const [todaySales, mtdSales] = [today.sales, mtd.sales];
    const [todayRefunds, mtdRefunds, todayPaymentMix] = [
      today.refundsTotal,
      mtd.refundsTotal,
      today.paymentMix,
    ];

    return {
      today: {
        grossSales: todaySales.grossSales,
        netSales: todaySales.netSales,
        taxTotal: todaySales.taxTotal,
        subtotalSales: todaySales.subtotalSales,
        orderCount: todaySales.orderCount,
        avgOrderValue: todaySales.avgOrderValue,
        refundsTotal: todayRefunds,
      },
      mtd: {
        grossSales: mtdSales.grossSales,
        netSales: mtdSales.netSales,
        taxTotal: mtdSales.taxTotal,
        subtotalSales: mtdSales.subtotalSales,
        orderCount: mtdSales.orderCount,
        avgOrderValue: mtdSales.avgOrderValue,
        refundsTotal: mtdRefunds,
      },
      paymentMix: {
        cash: todayPaymentMix.cash,
        card: todayPaymentMix.card,
        momo: todayPaymentMix.momo,
      },
      openOrders,
      lowStockCount: lowStock,
      anomalySummary: {
        openCount: anomalies.openCount,
        highCount: anomalies.highCount,
      },
      reservationsTodayCount: reservationsToday,
      eventsTodayCount: eventsToday,
      calculatedAt: new Date().toISOString(),
    };
  }

  // ── Manager Dashboard ──

  async getManagerDashboard(orgId: string, branchId: string) {
    const [{ sales: todaySales }, openOrders, lowStock, anomalies, reservationsToday] =
      await Promise.all([
        this.figures(orgId, branchId, 'TODAY'),
        this.countOpenOrders(orgId, branchId),
        this.countLowStock(orgId, branchId),
        this.countAnomalies(orgId, branchId),
        this.countReservationsToday(orgId, branchId),
      ]);

    // Shift/till summary for the branch today
    const activeShifts = await this.prisma.shift.count({
      where: { orgId, branchId, status: 'OPEN' },
    });
    const activeTills = await this.prisma.tillSession.count({
      where: { orgId, branchId, status: 'OPEN' },
    });

    return {
      today: {
        grossSales: todaySales.grossSales,
        netSales: todaySales.netSales,
        taxTotal: todaySales.taxTotal,
        subtotalSales: todaySales.subtotalSales,
        orderCount: todaySales.orderCount,
        avgOrderValue: todaySales.avgOrderValue,
      },
      openOrders,
      lowStockCount: lowStock,
      anomalySummary: {
        openCount: anomalies.openCount,
        highCount: anomalies.highCount,
      },
      shiftSummary: {
        activeShifts,
        activeTills,
      },
      reservationsTodayCount: reservationsToday,
      calculatedAt: new Date().toISOString(),
    };
  }

  // ── Payment Mix ──

  async getPaymentMix(orgId: string, branchId: string | null) {
    const fig = await this.figures(orgId, branchId, 'TODAY');
    const mix = fig.paymentMix;
    return {
      cash: mix.cash,
      card: mix.card,
      momo: mix.momo,
      // T17: the register's own total of the three, not a sum here (money.taken_cash + card + momo).
      total: fig.threeTotal,
      date: fig.days.to,
      calculatedAt: new Date().toISOString(),
    };
  }

  // ── Open Orders ──

  /**
   * MP0-09 — `/dash/open-orders`.
   *
   * The rows are still the 50 oldest open orders. What changed is that the response now
   * carries the REAL number of open orders alongside them, from the same `where` clause
   * the dashboard counts use, so `/dash/open-orders.total` and
   * `/dash/manager.openOrders` are guaranteed to agree (live repro: the list reported
   * `count: 50` while the branch actually had 107 open orders).
   *
   * Additive only — `count` and `orders` keep their existing meaning so today's Manager
   * Overview keeps working:
   *   `count`     — rows returned in THIS response (page length; equals `total` only when
   *                 the branch has 50 or fewer open orders). Retained for compatibility;
   *                 prefer `total`.
   *   `total`     — every open order matching the shared definition (not capped).
   *   `limit`     — the page cap applied (50).
   *   `truncated` — `total > count`, i.e. the rows are a preview.
   */
  async getOpenOrders(orgId: string, branchId: string | null) {
    const where = this.openOrdersWhere(orgId, branchId);

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          serviceType: true,
          total: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'asc' },
        take: this.OPEN_ORDERS_PAGE_LIMIT,
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      count: orders.length,
      total,
      limit: this.OPEN_ORDERS_PAGE_LIMIT,
      truncated: total > orders.length,
      orders,
    };
  }

  // ── Low Stock ──

  async getLowStock(orgId: string, branchId: string | null) {
    const where: any = {
      orgId,
      isActive: true,
      reorderLevel: { gt: 0 },
    };
    if (branchId) where.branchId = branchId;

    const items = await this.prisma.inventoryItem.findMany({
      where,
      select: {
        id: true,
        name: true,
        sku: true,
        unit: true,
        reorderLevel: true,
        reorderQty: true,
        stockBatches: {
          select: { remainingQty: true },
          where: { remainingQty: { gt: 0 } },
        },
      },
    });

    const lowItems: any[] = [];
    for (const item of items) {
      const totalQty = item.stockBatches.reduce(
        (sum, b) => sum.add(b.remainingQty),
        new Prisma.Decimal(0),
      );
      if (item.reorderLevel && totalQty.lessThanOrEqualTo(item.reorderLevel)) {
        lowItems.push({
          id: item.id,
          name: item.name,
          sku: item.sku,
          unit: item.unit,
          currentStock: totalQty,
          reorderLevel: item.reorderLevel,
          reorderQty: item.reorderQty,
        });
      }
    }

    return { count: lowItems.length, items: lowItems };
  }

  // ── Snapshots ──

  async listSnapshots(orgId: string, branchId: string | null) {
    const where: any = { orgId };
    if (branchId) where.branchId = branchId;

    return this.prisma.kpiSnapshot.findMany({
      where,
      orderBy: { calculatedAt: 'desc' },
      take: 20,
    });
  }

  // ── KPI Refresh ──

  async refreshKpi(
    orgId: string,
    branchId: string | null,
    scopeType: KpiScopeType,
    metricWindow: KpiMetricWindow,
    userId: string | null,
    auditMeta: { ipAddress?: string; userAgent?: string },
    /**
     * T17 part 2: the clock passes its run's transaction. It keeps one row per branch and business
     * day, written inside that transaction, and writes no audit line.
     */
    clockTx: Db | null = null,
  ) {
    const db: Db = clockTx ?? this.prisma;
    const [fig, openOrders, lowStock, anomalies, reservationsToday, eventsToday] =
      await Promise.all([
        this.figures(orgId, branchId, metricWindow === 'MTD' ? 'MTD' : 'TODAY', db),
        this.countOpenOrders(orgId, branchId),
        this.countLowStock(orgId, branchId),
        this.countAnomalies(orgId, branchId),
        this.countReservationsToday(orgId, branchId),
        this.countEventsToday(orgId, branchId),
      ]);
    const { sales, paymentMix, refundsTotal } = fig;

    const now = new Date();
    // T17: the snapshot is dated by the first business day of its window, not the server's midnight.
    const snapshotDate = new Date(`${fig.days.from}T00:00:00.000Z`);

    const figures = {
      grossSales: sales.grossSales,
      netSales: sales.netSales,
      paymentCash: paymentMix.cash,
      paymentCard: paymentMix.card,
      paymentMomo: paymentMix.momo,
      refundsTotal,
      ordersOpenCount: openOrders,
      ordersClosedCount: sales.orderCount,
      lowStockCount: lowStock,
      anomalyOpenCount: anomalies.openCount,
      anomalyHighCount: anomalies.highCount,
      reservationsTodayCount: reservationsToday,
      eventsTodayCount: eventsToday,
      avgOrderValue: sales.avgOrderValue,
      calculatedAt: now,
    };
    const place = { orgId, branchId, scopeType, metricWindow, snapshotDate };

    if (clockTx) {
      const kept = await db.kpiSnapshot.findFirst({
        where: place,
        orderBy: { calculatedAt: 'desc' },
      });
      return kept
        ? db.kpiSnapshot.update({ where: { id: kept.id }, data: figures })
        : db.kpiSnapshot.create({ data: { ...place, ...figures } });
    }

    const snapshot = await this.prisma.kpiSnapshot.create({ data: { ...place, ...figures } });

    await this.audit.log({
      action: 'KPI_REFRESH_TRIGGERED',
      actorUserId: userId,
      entityType: 'KpiSnapshot',
      entityId: snapshot.id,
      metadata: { scopeType, metricWindow, orgId, branchId },
      ipAddress: auditMeta.ipAddress,
      userAgent: auditMeta.userAgent,
    });

    return snapshot;
  }

  // ── Stream Metrics (lightweight polling-compatible snapshot) ──

  async getStreamMetrics(orgId: string, branchId: string | null) {
    const [{ sales }, openOrders, anomalies] = await Promise.all([
      this.figures(orgId, branchId, 'TODAY'),
      this.countOpenOrders(orgId, branchId),
      this.countAnomalies(orgId, branchId),
    ]);

    return {
      grossSales: sales.grossSales,
      netSales: sales.netSales,
      openOrders,
      anomalyOpenCount: anomalies.openCount,
      orderCount: sales.orderCount,
      timestamp: new Date().toISOString(),
    };
  }
}
