import { Test, TestingModule } from '@nestjs/testing';
import { DashboardsService } from './dashboards.service';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { JobsService } from '../jobs/jobs.service';
import { MeasuresService } from '../../measures/measures.service';
import { Decimal } from '@prisma/client/runtime/library';

/**
 * T17 part 6: the dashboards add up nothing themselves; every money figure is the register's
 * (MeasuresService.values). These tests hold the dashboards to the register's answers and keep the
 * invariants the older tests guarded (MP0-09 open orders, MP0-10 gross = net + tax, zeros not nulls).
 */
describe('DashboardsService', () => {
  let service: DashboardsService;
  let prisma: any;
  let audit: any;
  let measures: any;

  const orgId = 'org-1';
  const branchId = 'branch-1';
  const TODAY = '2026-12-31';

  /** The register's answers, by measure id (strings, as the database returns them). */
  let figures: Record<string, string | null>;

  beforeEach(async () => {
    prisma = {
      order: { count: jest.fn(), findMany: jest.fn() },
      branch: { findMany: jest.fn().mockResolvedValue([{ id: branchId }]) },
      inventoryItem: { findMany: jest.fn() },
      anomalyEvent: { count: jest.fn() },
      reservation: { count: jest.fn() },
      event: { count: jest.fn() },
      shift: { count: jest.fn() },
      tillSession: { count: jest.fn() },
      kpiSnapshot: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      kpiSubscription: { findMany: jest.fn() },
    };
    audit = { log: jest.fn().mockResolvedValue(undefined) };
    figures = {};
    measures = {
      today: jest.fn().mockResolvedValue(TODAY),
      values: jest.fn(async (_ctx: unknown, ids: string[]) =>
        Object.fromEntries(
          ids.map((id) => [id, figures[id] == null ? null : new Decimal(figures[id] as string)]),
        ),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        { provide: JobsService, useValue: { register: jest.fn() } },
        { provide: MeasuresService, useValue: measures },
      ],
    }).compile();

    service = module.get<DashboardsService>(DashboardsService);
  });

  function counts(open = 3) {
    prisma.order.count.mockResolvedValue(open);
    prisma.inventoryItem.findMany.mockResolvedValue([]);
    prisma.anomalyEvent.count.mockResolvedValue(0);
    prisma.reservation.count.mockResolvedValue(0);
    prisma.event.count.mockResolvedValue(0);
    prisma.shift.count.mockResolvedValue(1);
    prisma.tillSession.count.mockResolvedValue(1);
  }

  /** charged = net + tax, as the register keeps it (T17-D23). */
  function mockDefaults() {
    figures = {
      'sales.charged': '510000',
      'sales.net': '490000',
      'tax.day': '20000',
      'sales.gross': '500000',
      'loss.discounts': '10000',
      'loss.refunds': '15000',
      'sales.bills': '20',
      'sales.avg_bill': '24500',
      'money.taken': '480000',
      'money.taken_cash': '300000',
      'money.taken_card': '100000',
      'money.taken_momo': '80000',
      'money.taken_ccm': '480000',
    };
    counts();
  }

  const askedFor = () => measures.values.mock.calls.map((c: any[]) => c[1]).flat();
  const filtersOf = (i = 0) => measures.values.mock.calls[i][2];

  // ── Today Summary ──

  it('today summary: every money figure is the register answer', async () => {
    mockDefaults();

    const result = await service.getTodaySummary(orgId, branchId);

    expect(result.date).toBe(TODAY);
    expect(result.grossSales).toEqual(new Decimal(510000));
    expect(result.netSales).toEqual(new Decimal(490000));
    expect(result.taxTotal).toEqual(new Decimal(20000));
    expect(result.subtotalSales).toEqual(new Decimal(500000));
    expect(result.discountTotal).toEqual(new Decimal(10000));
    expect(result.refundsTotal).toEqual(new Decimal(15000));
    expect(result.paymentMix.cash).toEqual(new Decimal(300000));
    expect(result.paymentMix.card).toEqual(new Decimal(100000));
    expect(result.paymentMix.momo).toEqual(new Decimal(80000));
    expect(result.closedOrders).toBe(20);
    expect(result.avgOrderValue).toEqual(new Decimal(24500));
    expect(result.openOrders).toBe(3);
    expect(result.calculatedAt).toBeDefined();
    expect(filtersOf()).toEqual({ from: TODAY, to: TODAY, branchIds: [branchId] });
  });

  // ── Owner Dashboard ──

  it('owner dashboard asks the register for today and for the month so far', async () => {
    mockDefaults();

    const result = await service.getOwnerDashboard(orgId, branchId);

    expect(result.today).toBeDefined();
    expect(result.mtd).toBeDefined();
    expect(result.paymentMix).toBeDefined();
    expect(result.openOrders).toBeDefined();
    expect(result.lowStockCount).toBeDefined();
    expect(result.anomalySummary).toBeDefined();
    expect(result.reservationsTodayCount).toBeDefined();
    expect(result.eventsTodayCount).toBeDefined();
    expect(result.calculatedAt).toBeDefined();
    const windows = measures.values.mock.calls.map((c: any[]) => c[2]);
    expect(windows).toEqual(
      expect.arrayContaining([
        { from: TODAY, to: TODAY, branchIds: [branchId] },
        { from: '2026-12-01', to: TODAY, branchIds: [branchId] },
      ]),
    );
  });

  it('a whole-company dashboard reads every branch of the organisation', async () => {
    mockDefaults();
    prisma.branch.findMany.mockResolvedValue([{ id: 'b-a' }, { id: 'b-b' }]);

    await service.getOwnerDashboard(orgId, null);

    expect(prisma.branch.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { organizationId: orgId } }),
    );
    expect(filtersOf().branchIds).toEqual(['b-a', 'b-b']);
  });

  // ── Manager Dashboard ──

  it('should return manager dashboard with shift/till summary', async () => {
    mockDefaults();

    const result = await service.getManagerDashboard(orgId, branchId);

    expect(result.today.grossSales).toEqual(new Decimal(510000));
    expect(result.openOrders).toBeDefined();
    expect(result.shiftSummary.activeShifts).toBe(1);
    expect(result.shiftSummary.activeTills).toBe(1);
    expect(result.reservationsTodayCount).toBe(0);
  });

  // ── Payment Mix ──

  it('payment mix: the total is the register total of the three methods, not a sum here', async () => {
    mockDefaults();
    figures['money.taken_ccm'] = '480001'; // proves the page shows the register figure

    const result = await service.getPaymentMix(orgId, branchId);

    expect(result.cash).toEqual(new Decimal(300000));
    expect(result.card).toEqual(new Decimal(100000));
    expect(result.momo).toEqual(new Decimal(80000));
    expect(result.total).toEqual(new Decimal(480001));
    expect(result.date).toBe(TODAY);
  });

  // ── Open Orders ──

  it('should return open orders list', async () => {
    prisma.order.findMany.mockResolvedValue([
      {
        id: 'o1',
        orderNumber: 'ORD-001',
        status: 'NEW',
        serviceType: 'DINE_IN',
        total: new Decimal(25000),
        createdAt: new Date(),
      },
    ]);
    prisma.order.count.mockResolvedValue(1);

    const result = await service.getOpenOrders(orgId, branchId);

    expect(result.count).toBe(1);
    expect(result.total).toBe(1);
    expect(result.truncated).toBe(false);
    expect(result.orders[0].orderNumber).toBe('ORD-001');
    expect(prisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ orgId, branchId }),
      }),
    );
  });

  // ── MP0-09: open-order count parity ──

  describe('MP0-09 open-order count parity', () => {
    /** 107 open orders in the branch; the list can only carry 50 of them. */
    const OPEN_ORDER_TOTAL = 107;

    function mockOversizedOpenOrders() {
      const rows = Array.from({ length: 50 }, (_, i) => ({
        id: `o${i + 1}`,
        orderNumber: `ORD-${String(i + 1).padStart(3, '0')}`,
        status: 'SENT',
        serviceType: 'DINE_IN',
        total: new Decimal(10000),
        createdAt: new Date(2026, 7, 20, 8, i),
      }));
      prisma.order.findMany.mockResolvedValue(rows);
      prisma.order.count.mockResolvedValue(OPEN_ORDER_TOTAL);
    }

    it('reports the real total next to the capped rows', async () => {
      mockOversizedOpenOrders();

      const result = await service.getOpenOrders(orgId, branchId);

      expect(result.orders).toHaveLength(50);
      expect(result.count).toBe(50);
      expect(result.limit).toBe(50);
      expect(result.total).toBe(OPEN_ORDER_TOTAL);
      expect(result.truncated).toBe(true);
    });

    it('agrees with /dash/manager.openOrders on the same fixture', async () => {
      mockOversizedOpenOrders();
      mockDefaults();
      prisma.order.count.mockResolvedValue(OPEN_ORDER_TOTAL);

      const list = await service.getOpenOrders(orgId, branchId);
      const manager = await service.getManagerDashboard(orgId, branchId);
      const summary = await service.getTodaySummary(orgId, branchId);

      expect(list.total).toBe(manager.openOrders);
      expect(list.total).toBe(summary.openOrders);
      expect(manager.openOrders).toBe(OPEN_ORDER_TOTAL);
    });

    it('uses one shared definition of "open" for the list and the count', async () => {
      mockOversizedOpenOrders();

      await service.getOpenOrders(orgId, branchId);
      const listWhere = prisma.order.findMany.mock.calls[0][0].where;
      const countWhere = prisma.order.count.mock.calls[0][0].where;

      expect(listWhere).toEqual(countWhere);
      expect(listWhere.status).toEqual({
        in: ['NEW', 'SENT', 'IN_KITCHEN', 'READY', 'SERVED'],
      });
    });
  });

  // ── MP0-10: gross/net ordering ──

  describe('MP0-10 gross vs net sales', () => {
    const NET = '27954840';
    const TAX = '5059260';
    const CHARGED = '33014100'; // = NET + TAX
    const GROSS = '28107000';

    function mockLiveShapedSales() {
      figures = {
        'sales.charged': CHARGED,
        'sales.net': NET,
        'tax.day': TAX,
        'sales.gross': GROSS,
        'loss.discounts': '152160',
        'sales.bills': '374',
      };
      counts(0);
    }

    it('today-summary: gross >= net, and gross = net + tax', async () => {
      mockLiveShapedSales();

      const result = await service.getTodaySummary(orgId, branchId);

      expect(result.grossSales).toEqual(new Decimal(CHARGED));
      expect(result.netSales).toEqual(new Decimal(NET));
      expect(result.taxTotal).toEqual(new Decimal(TAX));
      expect(result.subtotalSales).toEqual(new Decimal(GROSS));
      expect(new Decimal(result.grossSales).gte(new Decimal(result.netSales))).toBe(true);
      expect(new Decimal(result.netSales).add(result.taxTotal)).toEqual(
        new Decimal(result.grossSales),
      );
    });

    it('manager, owner and stream metrics use the same definition', async () => {
      mockLiveShapedSales();

      const manager = await service.getManagerDashboard(orgId, branchId);
      const owner = await service.getOwnerDashboard(orgId, branchId);
      const stream = await service.getStreamMetrics(orgId, branchId);

      for (const scope of [manager.today, owner.today, owner.mtd]) {
        expect(scope.grossSales).toEqual(new Decimal(CHARGED));
        expect(scope.netSales).toEqual(new Decimal(NET));
      }
      expect(stream.grossSales).toEqual(new Decimal(CHARGED));
      expect(stream.netSales).toEqual(new Decimal(NET));
      // every one of them asked the register for the same three measures
      const asked = askedFor();
      for (const id of ['sales.charged', 'sales.net', 'tax.day'])
        expect(asked.filter((x: string) => x === id)).toHaveLength(4);
    });

    it('an empty day returns zeros, not nulls', async () => {
      figures = {};
      counts(0);

      const result = await service.getTodaySummary(orgId, branchId);

      expect(result.grossSales).toEqual(new Decimal(0));
      expect(result.netSales).toEqual(new Decimal(0));
      expect(result.subtotalSales).toEqual(new Decimal(0));
      expect(result.refundsTotal).toEqual(new Decimal(0));
      expect(result.closedOrders).toBe(0);
    });
  });

  // ── Low Stock ──

  it('should detect low stock items', async () => {
    prisma.inventoryItem.findMany.mockResolvedValue([
      {
        id: 'inv-1',
        reorderLevel: new Decimal(10),
        stockBatches: [{ remainingQty: new Decimal(3) }],
        name: 'Flour',
        sku: 'FLR-001',
        unit: 'kg',
        reorderQty: new Decimal(50),
      },
      {
        id: 'inv-2',
        reorderLevel: new Decimal(5),
        stockBatches: [{ remainingQty: new Decimal(20) }],
        name: 'Sugar',
        sku: 'SGR-001',
        unit: 'kg',
        reorderQty: new Decimal(25),
      },
    ]);

    const result = await service.getLowStock(orgId, branchId);

    expect(result.count).toBe(1);
    expect(result.items[0].name).toBe('Flour');
    expect(result.items[0].currentStock).toEqual(new Decimal(3));
  });

  it('should return empty when no low stock', async () => {
    prisma.inventoryItem.findMany.mockResolvedValue([]);

    const result = await service.getLowStock(orgId, branchId);

    expect(result.count).toBe(0);
    expect(result.items).toEqual([]);
  });

  // ── KPI Refresh ──

  it('should create a KPI snapshot and audit log', async () => {
    mockDefaults();
    prisma.kpiSnapshot.create.mockResolvedValue({ id: 'snap-1' });

    const result = await service.refreshKpi(orgId, branchId, 'BRANCH', 'TODAY', 'user-1', {
      ipAddress: '127.0.0.1',
      userAgent: 'test',
    });

    expect(result.id).toBe('snap-1');
    expect(prisma.kpiSnapshot.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          orgId,
          branchId,
          scopeType: 'BRANCH',
          metricWindow: 'TODAY',
          snapshotDate: new Date(`${TODAY}T00:00:00.000Z`),
          grossSales: new Decimal(510000),
          refundsTotal: new Decimal(15000),
          ordersClosedCount: 20,
        }),
      }),
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'KPI_REFRESH_TRIGGERED',
        actorUserId: 'user-1',
        entityType: 'KpiSnapshot',
        entityId: 'snap-1',
      }),
    );
  });

  it('should use the month so far when metricWindow is MTD', async () => {
    mockDefaults();
    prisma.kpiSnapshot.create.mockResolvedValue({ id: 'snap-2' });

    await service.refreshKpi(orgId, branchId, 'OWNER', 'MTD', 'user-1', {});

    expect(filtersOf()).toEqual({ from: '2026-12-01', to: TODAY, branchIds: [branchId] });
    expect(prisma.kpiSnapshot.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          metricWindow: 'MTD',
          snapshotDate: new Date('2026-12-01T00:00:00.000Z'),
        }),
      }),
    );
  });

  it("the clock's snapshot is written in its run's transaction, kept once a day, and not audited (T17-D22)", async () => {
    mockDefaults();
    const tx = {
      kpiSnapshot: {
        findFirst: jest.fn().mockResolvedValue({ id: 'kept-1' }),
        update: jest.fn().mockResolvedValue({ id: 'kept-1' }),
        create: jest.fn(),
      },
    };

    const s = await service.refreshKpi(orgId, branchId, 'BRANCH', 'TODAY', null, {}, tx as any);

    expect(s.id).toBe('kept-1');
    expect(tx.kpiSnapshot.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'kept-1' } }),
    );
    expect(prisma.kpiSnapshot.create).not.toHaveBeenCalled();
    expect(prisma.kpiSnapshot.update).not.toHaveBeenCalled();
    expect(audit.log).not.toHaveBeenCalled();
    // and the register read its figures in the same transaction
    expect(measures.values.mock.calls[0][3]).toEqual({ db: tx });
  });

  // ── Snapshots List ──

  it('should list snapshots ordered by calculatedAt desc', async () => {
    prisma.kpiSnapshot.findMany.mockResolvedValue([
      { id: 'snap-1', scopeType: 'BRANCH', calculatedAt: new Date() },
    ]);

    const result = await service.listSnapshots(orgId, branchId);

    expect(result).toHaveLength(1);
    expect(prisma.kpiSnapshot.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { orgId, branchId },
        orderBy: { calculatedAt: 'desc' },
        take: 20,
      }),
    );
  });

  // ── Stream Metrics ──

  it('should return lightweight stream metrics', async () => {
    mockDefaults();

    const result = await service.getStreamMetrics(orgId, branchId);

    expect(result.grossSales).toEqual(new Decimal(510000));
    expect(result.netSales).toEqual(new Decimal(490000));
    expect(result.openOrders).toBeDefined();
    expect(result.anomalyOpenCount).toBeDefined();
    expect(result.orderCount).toBe(20);
    expect(result.timestamp).toBeDefined();
  });

  // ── Branch Isolation ──

  it('should scope the register to the branch asked for', async () => {
    mockDefaults();

    await service.getTodaySummary(orgId, branchId);

    expect(measures.values.mock.calls[0][0]).toEqual({ organizationId: orgId, branchId });
    expect(filtersOf().branchIds).toEqual([branchId]);
    expect(prisma.branch.findMany).not.toHaveBeenCalled();
  });

  // ── Anomaly Summary ──

  it('should count open and high-severity anomalies', async () => {
    counts(0);
    prisma.anomalyEvent.count
      .mockResolvedValueOnce(5) // open count
      .mockResolvedValueOnce(2); // high count

    const result = await service.getOwnerDashboard(orgId, branchId);

    expect(result.anomalySummary.openCount).toBe(5);
    expect(result.anomalySummary.highCount).toBe(2);
  });
});
