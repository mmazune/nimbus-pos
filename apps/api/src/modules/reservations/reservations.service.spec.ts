import { Test, TestingModule } from '@nestjs/testing';
import { ReservationsService } from './reservations.service';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { Decimal } from '@prisma/client/runtime/library';
import { NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
// The day lock and the payment guards (F8) are proven against the database in
// test/rt9-*.e2e-spec.ts; these unit tests keep to the service's own logic.
jest.mock('../../common/day/day-open', () => ({
  assertDayOpen: jest.fn().mockResolvedValue({ id: 'bd-1', day: '2026-12-26', number: 1, status: 'OPEN' }),
  drawerLockShared: jest.fn(),
  lockDayExclusive: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../common/pay/payment-guards', () => ({
  assertNoPendingPayment: jest.fn().mockResolvedValue(undefined),
  assertReferenceFree: jest.fn().mockResolvedValue(undefined),
}));
// Numbers come from the one allocator (proven against the database by
// test/t13-numbers.e2e-spec.ts); here each kind counts up from 1, as the old generators did.
jest.mock('../../common/numbering/allocate', () => {
  const seen = new Map<string, number>();
  const prefixes: Record<string, string> = {
    journal: 'JNL',
    invoice: 'INV',
    arReceipt: 'RCP',
    arCreditNote: 'AR-CN',
    apBill: 'BILL',
    apPayment: 'AP-PAY',
    apCreditNote: 'CN',
    shift: 'SHF',
    employee: 'EMP',
    contract: 'CTR',
    transfer: 'TRF',
    reservation: 'RES',
    event: 'EVT',
    booking: 'BKG',
    ticket: 'TKT',
  };
  const width: Record<string, number> = { employee: 5, contract: 5 };
  return {
    allocateNumber: jest.fn(async (_db: unknown, kind: string, scope: string, prefix?: string) => {
      const p = prefix ?? prefixes[kind];
      const n = (seen.get(`${kind}:${scope}:${p}`) ?? 0) + 1;
      seen.set(`${kind}:${scope}:${p}`, n);
      return `${p}-${String(n).padStart(width[kind] ?? 6, '0')}`;
    }),
  };
});

import { allocateNumber } from '../../common/numbering/allocate';

describe('ReservationsService', () => {
  let service: ReservationsService;
  let prisma: any;
  let audit: any;

  const ctx = {
    branchId: 'branch-1',
    organizationId: 'org-1',
  };
  const meta = { ipAddress: '127.0.0.1', userAgent: 'test' };

  beforeEach(async () => {
    prisma = {
      reservation: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn(),
      },
      reservationDeposit: {
        create: jest.fn(),
        findMany: jest.fn(),
        updateMany: jest.fn(),
      },
      reservationEvent: {
        create: jest.fn().mockResolvedValue({}),
        findMany: jest.fn(),
      },
      table: {
        findFirst: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      order: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      // The branch's own time zone.
      branch: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Kampala' }) },
      // The business day ends at the settings' hour (unset here, so 5).
      orgSettings: { findUnique: jest.fn().mockResolvedValue(null) },
      // The seated order is numbered by the allocator, in a transaction.
      $executeRaw: jest.fn().mockResolvedValue(0),
      $queryRaw: jest.fn().mockResolvedValue([{ max: null }]),
      $transaction: jest.fn((cb: any) => cb(prisma)),
    };
    audit = { log: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReservationsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();

    service = module.get<ReservationsService>(ReservationsService);
  });

  // ── Create Reservation ──

  it('should create a reservation successfully', async () => {
    prisma.reservation.findFirst.mockResolvedValueOnce(null); // no last reservation (number gen)
    prisma.reservation.create.mockResolvedValue({
      id: 'res-1',
      orgId: 'org-1',
      branchId: 'branch-1',
      reservationNumber: 'RES-000001',
      customerName: 'John Doe',
      partySize: 4,
      status: 'PENDING',
      table: null,
      deposits: [],
      events: [],
    });

    const result = await service.create(
      'user-1',
      ctx,
      {
        customerName: 'John Doe',
        partySize: 4,
        reservationAt: '2026-04-01T19:00:00Z',
      },
      meta,
    );

    expect(result.reservationNumber).toBe('RES-000001');
    expect(result.status).toBe('PENDING');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'RESERVATION_CREATED' }),
    );
  });

  it('should increment reservation number from last reservation', async () => {
    // The number comes from the one allocator (counter + numeric MAX, proven in
    // test/t13-numbers.e2e-spec.ts); here it hands back the next number after RES-000010.
    (allocateNumber as jest.Mock).mockResolvedValueOnce('RES-000011');
    prisma.reservation.create.mockResolvedValue({
      id: 'res-2',
      reservationNumber: 'RES-000011',
      status: 'PENDING',
      table: null,
      deposits: [],
      events: [],
    });

    await service.create(
      'user-1',
      ctx,
      {
        customerName: 'Jane Doe',
        partySize: 2,
        reservationAt: '2026-04-01T20:00:00Z',
      },
      meta,
    );

    expect(prisma.reservation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ reservationNumber: 'RES-000011' }),
      }),
    );
  });

  it('should throw NotFoundException when table not found on create', async () => {
    prisma.table.findFirst.mockResolvedValue(null);

    await expect(
      service.create(
        'user-1',
        ctx,
        {
          customerName: 'John',
          partySize: 2,
          reservationAt: '2026-04-01T19:00:00Z',
          tableId: 'bad-table',
        },
        meta,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('should detect table conflict on create', async () => {
    prisma.table.findFirst.mockResolvedValue({ id: 'table-1', label: 'T1' });
    prisma.reservation.findMany.mockResolvedValue([
      {
        id: 'existing-res',
        reservationAt: new Date('2026-04-01T18:00:00Z'),
        expectedDurationMinutes: 120,
      },
    ]);
    prisma.reservation.findFirst.mockResolvedValueOnce(null); // number gen

    await expect(
      service.create(
        'user-1',
        ctx,
        {
          customerName: 'John',
          partySize: 2,
          reservationAt: '2026-04-01T19:00:00Z',
          tableId: 'table-1',
        },
        meta,
      ),
    ).rejects.toThrow(ConflictException);
  });

  // ── Confirm (guarded transition) ──

  it('should confirm a PENDING reservation', async () => {
    prisma.reservation.findFirst
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'PENDING',
        reservationNumber: 'RES-000001',
        notes: null,
      })
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'CONFIRMED',
        confirmedAt: new Date(),
        table: null,
        deposits: [],
        events: [],
      });
    prisma.reservation.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.confirm('res-1', 'user-1', ctx, {}, meta);

    expect(result.status).toBe('CONFIRMED');
    expect(prisma.reservation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'res-1', status: { in: ['PENDING'] } }),
      }),
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'RESERVATION_CONFIRMED' }),
    );
  });

  it('should reject confirm on CANCELLED reservation', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      status: 'CANCELLED',
      reservationNumber: 'RES-000001',
    });

    await expect(service.confirm('res-1', 'user-1', ctx, {}, meta)).rejects.toThrow(
      ConflictException,
    );
  });

  it('should raise ConflictException when confirm loses the concurrency race', async () => {
    prisma.reservation.findFirst.mockResolvedValueOnce({
      id: 'res-1',
      status: 'PENDING',
      reservationNumber: 'RES-000001',
      notes: null,
    });
    prisma.reservation.updateMany.mockResolvedValue({ count: 0 }); // another request won

    await expect(service.confirm('res-1', 'user-1', ctx, {}, meta)).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.reservationEvent.create).not.toHaveBeenCalled();
  });

  // ── Seat ──

  it('should seat a CONFIRMED reservation', async () => {
    prisma.reservation.findFirst
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'CONFIRMED',
        reservationNumber: 'RES-000001',
        tableId: 'table-1',
      })
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'SEATED',
        seatedAt: new Date(),
        tableId: 'table-1',
        table: { id: 'table-1', label: 'T1' },
        deposits: [],
        events: [],
        seatedOrder: null,
      });
    prisma.table.findFirst.mockResolvedValue({ id: 'table-1', label: 'T1' });
    prisma.reservation.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.seat('res-1', 'user-1', ctx, {}, meta);

    expect(result.status).toBe('SEATED');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'RESERVATION_SEATED' }),
    );
  });

  it('should require table when seating', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      status: 'CONFIRMED',
      reservationNumber: 'RES-000001',
      tableId: null,
    });

    await expect(service.seat('res-1', 'user-1', ctx, {}, meta)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('should create order when seating with createOrder=true', async () => {
    prisma.reservation.findFirst
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'CONFIRMED',
        reservationNumber: 'RES-000001',
        tableId: 'table-1',
      })
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'SEATED',
        seatedOrderId: 'order-1',
        table: { id: 'table-1', label: 'T1' },
        deposits: [],
        events: [],
        seatedOrder: { id: 'order-1' },
      });
    prisma.table.findFirst.mockResolvedValue({ id: 'table-1', label: 'T1' });
    prisma.order.findFirst.mockResolvedValue(null); // no last order
    prisma.order.create.mockResolvedValue({ id: 'order-1', orderNumber: 'ORD-000001' });
    prisma.reservation.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.seat('res-1', 'user-1', ctx, { createOrder: true }, meta);

    expect(result.seatedOrderId).toBe('order-1');
    expect(prisma.order.create).toHaveBeenCalled();
    expect(prisma.reservation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: { in: ['CONFIRMED'] } }),
        data: expect.objectContaining({ status: 'SEATED', seatedOrderId: 'order-1' }),
      }),
    );
  });

  // ── Complete (manual) ──

  it('should complete a SEATED reservation', async () => {
    prisma.reservation.findFirst
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'SEATED',
        reservationNumber: 'RES-000001',
        seatedOrderId: 'order-1',
      })
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'COMPLETED',
        completedAt: new Date(),
        table: null,
        deposits: [],
        events: [],
      });
    prisma.reservation.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.complete('res-1', 'user-1', ctx, {}, meta);

    expect(result.status).toBe('COMPLETED');
    expect(prisma.reservation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: { in: ['SEATED'] } }),
        data: expect.objectContaining({ status: 'COMPLETED' }),
      }),
    );
    expect(prisma.reservationEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: 'COMPLETED', metadata: { source: 'manual' } }),
      }),
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'RESERVATION_COMPLETED' }),
    );
  });

  it('should reject complete on a PENDING reservation', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      status: 'PENDING',
      reservationNumber: 'RES-000001',
    });

    await expect(service.complete('res-1', 'user-1', ctx, {}, meta)).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.reservation.updateMany).not.toHaveBeenCalled();
  });

  it('should reject complete on a CONFIRMED reservation', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      status: 'CONFIRMED',
      reservationNumber: 'RES-000001',
    });

    await expect(service.complete('res-1', 'user-1', ctx, {}, meta)).rejects.toThrow(
      ConflictException,
    );
  });

  it('should be idempotent: completing an already COMPLETED reservation returns it without a new event', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      status: 'COMPLETED',
      reservationNumber: 'RES-000001',
    });

    const result = await service.complete('res-1', 'user-1', ctx, {}, meta);

    expect(result.status).toBe('COMPLETED');
    expect(prisma.reservation.updateMany).not.toHaveBeenCalled();
    expect(prisma.reservationEvent.create).not.toHaveBeenCalled();
  });

  it('should resolve a manual/auto complete race in favour of the winner (no duplicate event)', async () => {
    prisma.reservation.findFirst
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'SEATED',
        reservationNumber: 'RES-000001',
      })
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'COMPLETED', // order-close auto-completion already won
      });
    prisma.reservation.updateMany.mockResolvedValue({ count: 0 });

    const result = await service.complete('res-1', 'user-1', ctx, {}, meta);

    expect(result.status).toBe('COMPLETED');
    expect(prisma.reservationEvent.create).not.toHaveBeenCalled();
  });

  // ── Auto-completion on order close ──

  it('should auto-complete a linked SEATED reservation when its order closes', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      reservationNumber: 'RES-000001',
    });
    prisma.reservation.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.completeForClosedOrder('order-1', ctx, 'cashier-1', meta);

    expect(result).toBe('res-1');
    expect(prisma.reservation.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ seatedOrderId: 'order-1', status: 'SEATED' }),
      }),
    );
    expect(prisma.reservationEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: 'COMPLETED',
          metadata: { source: 'order-close', orderId: 'order-1' },
        }),
      }),
    );
  });

  it('should do nothing when a closed order has no linked SEATED reservation', async () => {
    prisma.reservation.findFirst.mockResolvedValue(null);

    const result = await service.completeForClosedOrder('order-1', ctx, 'cashier-1', meta);

    expect(result).toBeNull();
    expect(prisma.reservation.updateMany).not.toHaveBeenCalled();
    expect(prisma.reservationEvent.create).not.toHaveBeenCalled();
  });

  it('should not double-complete when order-close loses the race with manual complete', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      reservationNumber: 'RES-000001',
    });
    prisma.reservation.updateMany.mockResolvedValue({ count: 0 }); // manual complete already won

    const result = await service.completeForClosedOrder('order-1', ctx, 'cashier-1', meta);

    expect(result).toBeNull();
    expect(prisma.reservationEvent.create).not.toHaveBeenCalled();
  });

  // ── Cancel ──

  it('should cancel a PENDING reservation', async () => {
    prisma.reservation.findFirst
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'PENDING',
        reservationNumber: 'RES-000001',
      })
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'CANCELLED',
        cancelledAt: new Date(),
        table: null,
        deposits: [],
        events: [],
      });
    prisma.reservation.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.cancel(
      'res-1',
      'user-1',
      ctx,
      { reason: 'Customer called to cancel' },
      meta,
    );

    expect(result.status).toBe('CANCELLED');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'RESERVATION_CANCELLED' }),
    );
  });

  it('should reject cancel on SEATED reservation', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      status: 'SEATED',
      reservationNumber: 'RES-000001',
    });

    await expect(service.cancel('res-1', 'user-1', ctx, { reason: 'test' }, meta)).rejects.toThrow(
      ConflictException,
    );
  });

  it('should handle deposit forfeit on cancel', async () => {
    prisma.reservation.findFirst
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'CONFIRMED',
        reservationNumber: 'RES-000001',
      })
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'CANCELLED',
        table: null,
        deposits: [],
        events: [],
      });
    prisma.reservation.updateMany.mockResolvedValue({ count: 1 });
    prisma.reservationDeposit.updateMany.mockResolvedValue({ count: 1 });

    await service.cancel(
      'res-1',
      'user-1',
      ctx,
      {
        reason: 'Late cancel',
        depositOutcome: 'FORFEIT',
      },
      meta,
    );

    expect(prisma.reservationDeposit.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'FORFEITED' },
      }),
    );
  });

  // ── No-Show ──

  it('should mark reservation as no-show', async () => {
    prisma.reservation.findFirst
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'CONFIRMED',
        reservationNumber: 'RES-000001',
      })
      .mockResolvedValueOnce({
        id: 'res-1',
        status: 'NO_SHOW',
        noShowAt: new Date(),
        table: null,
        deposits: [],
        events: [],
      });
    prisma.reservation.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.markNoShow('res-1', 'user-1', ctx, {}, meta);

    expect(result.status).toBe('NO_SHOW');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'RESERVATION_NO_SHOW' }),
    );
  });

  // ── Record Deposit ──

  it('should record a deposit successfully', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      status: 'PENDING',
      reservationNumber: 'RES-000001',
    });
    prisma.reservationDeposit.create.mockResolvedValue({
      id: 'dep-1',
      reservationId: 'res-1',
      amount: new Decimal(50),
      status: 'RECEIVED',
    });

    const result = await service.recordDeposit(
      'res-1',
      'user-1',
      ctx,
      {
        amount: 50,
        method: 'CASH',
      },
      meta,
    );

    expect(result.status).toBe('RECEIVED');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'RESERVATION_DEPOSIT_RECORDED' }),
    );
  });

  it('should reject deposit on cancelled reservation', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      status: 'CANCELLED',
      reservationNumber: 'RES-000001',
    });

    await expect(
      service.recordDeposit('res-1', 'user-1', ctx, { amount: 50 }, meta),
    ).rejects.toThrow(BadRequestException);
  });

  // ── Assign Table ──

  it('should assign a table to a reservation', async () => {
    prisma.reservation.findFirst.mockResolvedValueOnce({
      id: 'res-1',
      status: 'PENDING',
      reservationNumber: 'RES-000001',
      reservationAt: new Date('2026-04-01T19:00:00Z'),
      expectedDurationMinutes: 120,
    });
    prisma.table.findFirst.mockResolvedValue({ id: 'table-2', label: 'T2' });
    prisma.reservation.findMany.mockResolvedValue([]); // no conflicts
    prisma.reservation.update.mockResolvedValue({
      id: 'res-1',
      tableId: 'table-2',
      table: { id: 'table-2', label: 'T2' },
      deposits: [],
      events: [],
    });

    const result = await service.assignTable('res-1', 'user-1', ctx, { tableId: 'table-2' }, meta);

    expect(result.tableId).toBe('table-2');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'RESERVATION_TABLE_ASSIGNED' }),
    );
  });

  it('should reject table assignment on completed reservation', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      status: 'COMPLETED',
      reservationNumber: 'RES-000001',
    });

    await expect(
      service.assignTable('res-1', 'user-1', ctx, { tableId: 'table-1' }, meta),
    ).rejects.toThrow(BadRequestException);
  });

  // ── Find By Id ──

  it('should return reservation by id', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      status: 'PENDING',
      reservationNumber: 'RES-000001',
    });

    const result = await service.findById('res-1', ctx);
    expect(result.id).toBe('res-1');
  });

  it('should throw NotFoundException for non-existent reservation', async () => {
    prisma.reservation.findFirst.mockResolvedValue(null);

    await expect(service.findById('nonexistent', ctx)).rejects.toThrow(NotFoundException);
  });

  // ── List (active/history + pagination) ──

  it('should list reservations with pagination metadata', async () => {
    prisma.reservation.findMany.mockResolvedValue([
      {
        id: 'res-1',
        reservationNumber: 'RES-000001',
        status: 'PENDING',
        reservationAt: new Date('2999-01-01T19:00:00Z'),
      },
    ]);
    prisma.reservation.count.mockResolvedValue(1);

    const result = await service.list(ctx, { page: 1, pageSize: 20 });

    expect(result.data).toHaveLength(1);
    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(20);
    expect(result.totalPages).toBe(1);
    expect(result.data[0]).toHaveProperty('overdue');
  });

  it('should restrict scope=active to active statuses', async () => {
    prisma.reservation.findMany.mockResolvedValue([]);
    prisma.reservation.count.mockResolvedValue(0);

    await service.list(ctx, { scope: 'active' });

    expect(prisma.reservation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { in: ['PENDING', 'CONFIRMED', 'SEATED'] },
        }),
      }),
    );
  });

  it('should restrict scope=history to terminal statuses and sort newest-first', async () => {
    prisma.reservation.findMany.mockResolvedValue([]);
    prisma.reservation.count.mockResolvedValue(0);

    await service.list(ctx, { scope: 'history' });

    expect(prisma.reservation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { in: ['COMPLETED', 'CANCELLED', 'NO_SHOW'] },
        }),
        orderBy: [{ reservationAt: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('should clamp pageSize to the safe maximum', async () => {
    prisma.reservation.findMany.mockResolvedValue([]);
    prisma.reservation.count.mockResolvedValue(0);

    const result = await service.list(ctx, { pageSize: 5000 });

    expect(result.pageSize).toBe(100);
    expect(prisma.reservation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100 }),
    );
  });

  it('should default pageSize when unspecified', async () => {
    prisma.reservation.findMany.mockResolvedValue([]);
    prisma.reservation.count.mockResolvedValue(0);

    const result = await service.list(ctx, {});

    expect(result.pageSize).toBe(25);
  });

  it('should flag an overdue active reservation', async () => {
    prisma.reservation.findMany.mockResolvedValue([
      {
        id: 'res-late',
        status: 'CONFIRMED',
        reservationAt: new Date('2000-01-01T10:00:00Z'), // far in the past
      },
    ]);
    prisma.reservation.count.mockResolvedValue(1);

    const result = await service.list(ctx, { scope: 'active' });

    expect(result.data[0].overdue).toBe(true);
  });

  // ── List Upcoming ──

  it('should list upcoming reservations', async () => {
    prisma.reservation.findMany.mockResolvedValue([
      { id: 'res-1', status: 'CONFIRMED', reservationAt: new Date('2999-04-01T19:00:00Z') },
    ]);

    const result = await service.listUpcoming(ctx);
    expect(result).toHaveLength(1);
  });

  // ── Get Deposits ──

  it('should return deposits for a reservation', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      status: 'PENDING',
      reservationNumber: 'RES-000001',
    });
    prisma.reservationDeposit.findMany.mockResolvedValue([
      { id: 'dep-1', amount: new Decimal(50), status: 'RECEIVED' },
    ]);

    const result = await service.getDeposits('res-1', ctx);
    expect(result).toHaveLength(1);
  });

  // ── Get Events ──

  it('should return events for a reservation', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      status: 'PENDING',
      reservationNumber: 'RES-000001',
    });
    prisma.reservationEvent.findMany.mockResolvedValue([{ id: 'evt-1', type: 'CREATED' }]);

    const result = await service.getEvents('res-1', ctx);
    expect(result).toHaveLength(1);
  });

  // ── State Machine Guard ──

  it('should block PENDING → SEATED (must confirm first)', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      status: 'PENDING',
      reservationNumber: 'RES-000001',
      tableId: 'table-1',
    });

    await expect(service.seat('res-1', 'user-1', ctx, {}, meta)).rejects.toThrow(ConflictException);
  });

  it('should block COMPLETED → CANCELLED', async () => {
    prisma.reservation.findFirst.mockResolvedValue({
      id: 'res-1',
      status: 'COMPLETED',
      reservationNumber: 'RES-000001',
    });

    await expect(service.cancel('res-1', 'user-1', ctx, { reason: 'test' }, meta)).rejects.toThrow(
      ConflictException,
    );
  });
});
