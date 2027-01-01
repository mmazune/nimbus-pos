jest.mock('../../common/day/day-here', () => ({ ...jest.requireActual('../../common/day/day-here'), dayForWrite: jest.fn().mockResolvedValue('2026-12-26'), dayHere: jest.fn().mockResolvedValue({ id: 'bd-1', day: '2026-12-26', number: 1, status: 'OPEN' }) }));
import { ApprovalRequestsService } from '../approval-requests';
import { Test, TestingModule } from '@nestjs/testing';
import { RefundsService } from './refunds.service';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { Decimal } from '@prisma/client/runtime/library';
import * as bcrypt from 'bcrypt';
import {
  NotFoundException,
  ConflictException,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';

describe('RefundsService', () => {
  let service: RefundsService;
  let prisma: any;
  let audit: any;
  let approvals: any;

  const ctx = {
    branchId: 'branch-1',
    organizationId: 'org-1',
  };
  const meta = { ipAddress: '127.0.0.1', userAgent: 'test' };

  beforeEach(async () => {
    prisma = {
      order: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        // Re-read under the order lock
        findUniqueOrThrow: jest.fn().mockResolvedValue({ status: 'CLOSED' }),
      },
      payment: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ status: 'COMPLETED' }),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      refund: {
        create: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      orgSettings: {
        findUnique: jest.fn(),
      },
      user: {
        findUnique: jest.fn(),
      },
      // The payment row is locked inside the refund's transaction.
      $queryRaw: jest.fn().mockResolvedValue([]),
      $transaction: jest.fn((cb: any) => cb(prisma)),
    };
    approvals = {
      open: jest.fn().mockResolvedValue({ id: 'ar-1' }),
      decide: jest.fn().mockResolvedValue({}),
      registerEffect: jest.fn(),
    };
    audit = { log: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RefundsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        { provide: ApprovalRequestsService, useValue: approvals },
      ],
    }).compile();

    service = module.get<RefundsService>(RefundsService);
  });

  // ── the refund rule is the business day, not an amount ──

  const closedOrder = {
    id: 'order-1',
    orderNumber: 'A-1',
    branchId: 'branch-1',
    orgId: 'org-1',
    status: 'CLOSED',
  };
  const paidAt = (ago: number) => ({
    id: 'pay-1',
    orderId: 'order-1',
    amount: new Decimal(50000),
    method: 'CASH',
    status: 'COMPLETED',
    createdAt: new Date(Date.now() - ago),
  });

  it('a supervisor refunds at once on the day the bill was paid', async () => {
    prisma.order.findFirst.mockResolvedValue(closedOrder);
    prisma.payment.findFirst.mockResolvedValue(paidAt(60_000));
    prisma.refund.findMany.mockResolvedValue([]);
    prisma.orgSettings.findUnique.mockResolvedValue({ businessDayEndsHour: 5 });
    prisma.refund.create.mockResolvedValue({ id: 'r1', status: 'COMPLETED' });
    prisma.payment.findUnique.mockResolvedValue(paidAt(60_000));

    const result: any = await service.createRefund(
      'sup-1',
      ctx,
      'order-1',
      { paymentId: 'pay-1', amount: 2000, reason: 'cold' } as any,
      meta,
      ['pos:refund:create', 'pos:approvals:answer'],
    );
    expect(result.status).toBe('COMPLETED');
    expect(result.approvalRequestId).toBeNull();
    expect(approvals.open).not.toHaveBeenCalled();
  });

  it('a supervisor refund on an earlier day waits for a manager', async () => {
    prisma.order.findFirst.mockResolvedValue(closedOrder);
    prisma.payment.findFirst.mockResolvedValue(paidAt(3 * 24 * 3600_000));
    prisma.refund.findMany.mockResolvedValue([]);
    prisma.orgSettings.findUnique.mockResolvedValue({ businessDayEndsHour: 5 });
    prisma.refund.create.mockResolvedValue({ id: 'r2', status: 'PENDING' });
    prisma.order.findUnique.mockResolvedValue({ id: 'order-1', anomalyFlags: {} });
    prisma.order.update.mockResolvedValue({});

    const result: any = await service.createRefund(
      'sup-1',
      ctx,
      'order-1',
      { paymentId: 'pay-1', amount: 2000, reason: 'cold' } as any,
      meta,
      ['pos:refund:create', 'pos:approvals:answer'],
    );
    expect(result.status).toBe('PENDING');
    expect(result.needs).toBe('MANAGER');
    expect(approvals.open).toHaveBeenCalledWith(
      expect.anything(),
      ctx,
      expect.objectContaining({ kind: 'REFUND', level: 'MANAGER', subjectId: 'r2' }),
    );
  });

  it('a manager refunds at once on any day', async () => {
    prisma.order.findFirst.mockResolvedValue(closedOrder);
    prisma.payment.findFirst.mockResolvedValue(paidAt(3 * 24 * 3600_000));
    prisma.refund.findMany.mockResolvedValue([]);
    prisma.orgSettings.findUnique.mockResolvedValue({ businessDayEndsHour: 5 });
    prisma.refund.create.mockResolvedValue({ id: 'r3', status: 'COMPLETED' });
    prisma.payment.findUnique.mockResolvedValue(paidAt(3 * 24 * 3600_000));
    const result: any = await service.createRefund(
      'mgr-1',
      ctx,
      'order-1',
      { paymentId: 'pay-1', amount: 2000, reason: 'cold' } as any,
      meta,
      ['pos:refund:create', 'pos:approvals:answer-manager'],
    );
    expect(result.status).toBe('COMPLETED');
  });

  // ── (RF S16 strict): a mobile-money refund is done only when its send reference is typed ──

  const momoPaid = { ...paidAt(60_000), method: 'MOMO' };

  it('a mobile-money refund with no reference stays PENDING, waiting for its reference, with no approval request', async () => {
    prisma.order.findFirst.mockResolvedValue(closedOrder);
    prisma.payment.findFirst.mockResolvedValue(momoPaid);
    prisma.refund.findMany.mockResolvedValue([]);
    prisma.orgSettings.findUnique.mockResolvedValue({ businessDayEndsHour: 5 });
    prisma.refund.create.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'r-m1', ...data }),
    );
    const result: any = await service.createRefund(
      'sup-1',
      ctx,
      'order-1',
      { paymentId: 'pay-1', amount: 2000, reason: 'cold' } as any,
      meta,
      ['pos:refund:create', 'pos:approvals:answer'],
    );
    expect(result.status).toBe('PENDING');
    expect(result.metadata).toEqual(expect.objectContaining({ awaitingReference: true }));
    expect(result.approvedById).toBe('sup-1');
    expect(result.needs).toBe('REFERENCE');
    expect(approvals.open).not.toHaveBeenCalled();
    // The payment is not marked refunded: nothing has gone back to the phone yet.
    expect(prisma.payment.update).not.toHaveBeenCalled();
  });

  it('a mobile-money refund with its reference is COMPLETED at once', async () => {
    prisma.order.findFirst.mockResolvedValue(closedOrder);
    prisma.payment.findFirst.mockResolvedValue(momoPaid);
    prisma.refund.findMany.mockResolvedValue([]);
    prisma.orgSettings.findUnique.mockResolvedValue({ businessDayEndsHour: 5 });
    prisma.payment.findUnique.mockResolvedValue(momoPaid);
    prisma.refund.create.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'r-m2', ...data }),
    );
    const result: any = await service.createRefund(
      'sup-1',
      ctx,
      'order-1',
      { paymentId: 'pay-1', amount: 2000, reason: 'cold', reference: 'MP2612ABCD' } as any,
      meta,
      ['pos:refund:create', 'pos:approvals:answer'],
    );
    expect(result.status).toBe('COMPLETED');
    expect(result.metadata).toEqual(expect.objectContaining({ reference: 'MP2612ABCD' }));
  });

  it('typing the reference completes a refund that waits for it, under the payment lock, and audits it', async () => {
    prisma.refund.findFirst.mockResolvedValue({
      id: 'r-m1',
      branchId: 'branch-1',
      orgId: 'org-1',
      paymentId: 'pay-1',
      status: 'PENDING',
      approvedById: 'sup-1',
      amount: new Decimal(2000),
      metadata: { awaitingReference: true },
    });
    prisma.refund.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.refund.findUniqueOrThrow = jest
      .fn()
      .mockResolvedValue({ id: 'r-m1', status: 'COMPLETED', paymentId: 'pay-1' });
    prisma.payment.findUnique.mockResolvedValue(momoPaid);
    prisma.refund.findMany.mockResolvedValue([{ amount: new Decimal(2000) }]);
    const result: any = await service.recordReference('sup-1', ctx, 'r-m1', ' MP2612WXYZ ', meta);
    expect(result.status).toBe('COMPLETED');
    expect(prisma.refund.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'r-m1' }),
        data: expect.objectContaining({
          status: 'COMPLETED',
          metadata: expect.objectContaining({ reference: 'MP2612WXYZ', awaitingReference: false }),
        }),
      }),
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'REFUND_REFERENCE_RECORDED' }),
    );
  });

  it('a refund that is not waiting for a reference is refused with REFUND_NOT_AWAITING_REFERENCE', async () => {
    prisma.refund.findFirst.mockResolvedValue({
      id: 'r1',
      branchId: 'branch-1',
      orgId: 'org-1',
      paymentId: 'pay-1',
      status: 'COMPLETED',
      approvedById: 'sup-1',
      amount: new Decimal(2000),
      metadata: { reference: 'MP1' },
    });
    await expect(
      service.recordReference('sup-1', ctx, 'r1', 'MP2612WXYZ', meta),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'REFUND_NOT_AWAITING_REFERENCE' }),
    });
  });

  it('a later-day mobile-money refund approved by a manager still waits for its reference', async () => {
    const effect = approvals.registerEffect.mock.calls.find((c: any[]) => c[0] === 'REFUND');
    service.onModuleInit();
    const registered = approvals.registerEffect.mock.calls.find(
      (c: any[]) => c[0] === 'REFUND',
    )![1];
    void effect;
    const tx: any = {
      refund: {
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          id: 'r-m3',
          status: 'PENDING',
          paymentId: 'pay-1',
          metadata: { awaitingReference: true },
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      payment: { findUnique: jest.fn(), update: jest.fn() },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    await registered.approve(tx, { subjectId: 'r-m3' }, 'mgr-1');
    // D8: agreed but still PENDING (not APPROVED), so nothing counts it as given back yet
    expect(tx.refund.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { approvedById: 'mgr-1' } }),
    );
    expect(tx.payment.update).not.toHaveBeenCalled();
  });

  // ── Create Refund: Order not found ──

  it('should throw NotFoundException if order not found', async () => {
    prisma.order.findFirst.mockResolvedValue(null);

    await expect(
      service.createRefund(
        'user-1',
        ctx,
        'order-999',
        { paymentId: 'pay-1', amount: '1000', reason: 'Test' },
        meta,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  // ── Create Refund: Only CLOSED orders ──

  it('should reject refund on non-CLOSED order', async () => {
    prisma.order.findFirst.mockResolvedValue({
      id: 'order-1',
      status: 'SERVED',
      branchId: 'branch-1',
      orgId: 'org-1',
    });

    await expect(
      service.createRefund(
        'user-1',
        ctx,
        'order-1',
        { paymentId: 'pay-1', amount: '1000', reason: 'Test' },
        meta,
      ),
    ).rejects.toThrow(ConflictException);
  });

  // ── Create Refund: Payment not found ──

  it('should throw NotFoundException if payment not found', async () => {
    prisma.order.findFirst.mockResolvedValue({
      id: 'order-1',
      status: 'CLOSED',
      branchId: 'branch-1',
      orgId: 'org-1',
    });
    prisma.payment.findFirst.mockResolvedValue(null);

    await expect(
      service.createRefund(
        'user-1',
        ctx,
        'order-1',
        { paymentId: 'pay-999', amount: '1000', reason: 'Test' },
        meta,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  // ── Create Refund: Amount exceeds available ──

  it('should reject when refund amount exceeds available balance', async () => {
    prisma.order.findFirst.mockResolvedValue({
      id: 'order-1',
      status: 'CLOSED',
      branchId: 'branch-1',
      orgId: 'org-1',
    });
    prisma.payment.findFirst.mockResolvedValue({
      id: 'pay-1',
      orderId: 'order-1',
      branchId: 'branch-1',
      amount: new Decimal(10000),
      method: 'CASH',
      status: 'COMPLETED',
    });
    prisma.refund.findMany.mockResolvedValue([{ amount: new Decimal(8000), status: 'COMPLETED' }]);

    await expect(
      service.createRefund(
        'user-1',
        ctx,
        'order-1',
        { paymentId: 'pay-1', amount: '5000', reason: 'Too much' },
        meta,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  // ── approving answers the refund's request for approval ──

  it('approving a pending refund answers its request for approval', async () => {
    prisma.refund.findFirst.mockResolvedValue({ id: 'r2', status: 'PENDING' });
    prisma.approvalRequest = { findFirst: jest.fn().mockResolvedValue({ id: 'ar-1' }) };
    prisma.refund.findUniqueOrThrow = jest
      .fn()
      .mockResolvedValue({ id: 'r2', status: 'COMPLETED' });
    const r: any = await service.approveRefund('mgr-1', ctx, 'r2', {} as any, meta, [
      'pos:approvals:answer-manager',
    ]);
    expect(approvals.decide).toHaveBeenCalledWith(
      ctx,
      { id: 'mgr-1', permissions: ['pos:approvals:answer-manager'] },
      'ar-1',
      'APPROVE',
    );
    expect(r.status).toBe('COMPLETED');
  });

  it('should reject approval of non-PENDING refund', async () => {
    prisma.refund.findFirst.mockResolvedValue({ id: 'r2', status: 'COMPLETED' });
    await expect(service.approveRefund('mgr-1', ctx, 'r2', {} as any, meta, [])).rejects.toThrow(
      'Cannot approve a refund in COMPLETED status',
    );
  });

  // ── List Order Refunds ──

  it('should list refunds for an order', async () => {
    prisma.order.findFirst.mockResolvedValue({
      id: 'order-1',
      branchId: 'branch-1',
      orgId: 'org-1',
    });
    prisma.refund.findMany.mockResolvedValue([
      { id: 'ref-1', amount: new Decimal(2000), status: 'COMPLETED' },
      { id: 'ref-2', amount: new Decimal(3000), status: 'PENDING' },
    ]);

    const result = await service.listOrderRefunds(ctx, 'order-1');
    expect(result).toHaveLength(2);
  });

  // ── Post-Close Void: Success ──

  it('should void a recently-closed order with valid PIN', async () => {
    const pinHash = await bcrypt.hash('5678', 10);
    const closedAt = new Date(Date.now() - 5 * 60 * 1000); // 5 min ago
    prisma.order.findFirst.mockResolvedValue({
      id: 'order-1',
      status: 'CLOSED',
      branchId: 'branch-1',
      orgId: 'org-1',
      updatedAt: closedAt,
    });
    prisma.user.findUnique.mockResolvedValue({
      id: 'mgr-1',
      quickPinHash: pinHash,
    });
    prisma.$transaction.mockImplementation(async (cb: any) => {
      const tx = {
        // The void locks the order and re-reads it, and finds no refund.
        $queryRaw: jest.fn().mockResolvedValue([]),
        order: {
          update: jest.fn().mockResolvedValue({ id: 'order-1', status: 'VOIDED' }),
          findUniqueOrThrow: jest.fn().mockResolvedValue({ status: 'CLOSED' }),
        },
        refund: { count: jest.fn().mockResolvedValue(0), create: refundCreate },
        payment: {
          // Each payment handed back gets its COMPLETED Refund row
          findMany: jest.fn().mockResolvedValue([
            { id: 'pay-1', method: 'CASH', amount: new Decimal(6000) },
            { id: 'pay-2', method: 'CARD', amount: new Decimal(4000) },
          ]),
          updateMany: jest.fn().mockResolvedValue({ count: 2 }),
        },
      };
      return cb(tx);
    });
    const refundCreate = jest.fn().mockResolvedValue({});

    const result = await service.postCloseVoid(
      'mgr-1',
      ctx,
      'order-1',
      { reason: 'Customer complaint', managerPin: '5678' },
      meta,
    );

    expect(result.status).toBe('VOIDED');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ORDER_POST_CLOSE_VOIDED' }),
    );
    expect(refundCreate).toHaveBeenCalledTimes(2);
    expect(refundCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          paymentId: 'pay-1',
          status: 'COMPLETED',
          provider: 'CASH',
        }),
      }),
    );
  });

  // ── Post-Close Void: Window expired ──

  it('should reject post-close void after 15-minute window', async () => {
    const closedAt = new Date(Date.now() - 20 * 60 * 1000); // 20 min ago
    prisma.order.findFirst.mockResolvedValue({
      id: 'order-1',
      status: 'CLOSED',
      branchId: 'branch-1',
      orgId: 'org-1',
      updatedAt: closedAt,
    });

    await expect(
      service.postCloseVoid(
        'mgr-1',
        ctx,
        'order-1',
        { reason: 'Late void', managerPin: '1234' },
        meta,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  // ── Post-Close Void: Invalid PIN ──

  it('should reject post-close void with invalid PIN', async () => {
    const pinHash = await bcrypt.hash('5678', 10);
    const closedAt = new Date(Date.now() - 2 * 60 * 1000);
    prisma.order.findFirst.mockResolvedValue({
      id: 'order-1',
      status: 'CLOSED',
      branchId: 'branch-1',
      orgId: 'org-1',
      updatedAt: closedAt,
    });
    prisma.user.findUnique.mockResolvedValue({
      id: 'mgr-1',
      quickPinHash: pinHash,
    });

    await expect(
      service.postCloseVoid(
        'mgr-1',
        ctx,
        'order-1',
        { reason: 'Bad void', managerPin: '0000' },
        meta,
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  // ── Post-Close Void: Not CLOSED ──

  it('should reject post-close void on non-CLOSED order', async () => {
    prisma.order.findFirst.mockResolvedValue({
      id: 'order-1',
      status: 'SERVED',
      branchId: 'branch-1',
      orgId: 'org-1',
    });

    await expect(
      service.postCloseVoid('mgr-1', ctx, 'order-1', { reason: 'Nope', managerPin: '1234' }, meta),
    ).rejects.toThrow(ConflictException);
  });

  // ── Get Refund ──

  it('should get a single refund by id', async () => {
    prisma.refund.findFirst.mockResolvedValue({
      id: 'ref-1',
      status: 'COMPLETED',
      amount: new Decimal(5000),
      createdBy: { id: 'user-1', firstName: 'John', lastName: 'Doe' },
    });

    const result = await service.getRefund(ctx, 'ref-1');
    expect(result.id).toBe('ref-1');
  });

  it('should throw NotFoundException for unknown refund', async () => {
    prisma.refund.findFirst.mockResolvedValue(null);

    await expect(service.getRefund(ctx, 'ref-999')).rejects.toThrow(NotFoundException);
  });
});
