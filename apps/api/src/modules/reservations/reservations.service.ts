import { assertDayOpen } from '../../common/day/day-open';
import {
  businessDayAt,
  businessDayRange,
  parseBranchDateTime,
  resolveZone,
} from '../../common/day/branch-time';
import { allocateOrderNumber } from '../orders/order-number';
import { nextNumber, retryOnUnique } from '../../common/numbering/next-number';
import {
  Injectable,
  Optional,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import {
  ReservationStatus,
  ReservationSource,
  ReservationDepositStatus,
  ReservationEventType,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { QuickPinService } from '../auth/quick-pin.service';
import { claimDigits, lastFour, personFromPin } from '../../common/money/digits';
import {
  CreateReservationDto,
  ConfirmReservationDto,
  SeatReservationDto,
  CancelReservationDto,
  MarkNoShowDto,
  RecordDepositDto,
  ListReservationsQueryDto,
  AssignTableDto,
  CompleteReservationDto,
} from './dto';

interface BranchContext {
  branchId: string;
  organizationId: string;
}

interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

// ── State Machine ──

const VALID_TRANSITIONS: Record<string, string[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED', 'NO_SHOW'],
  CONFIRMED: ['SEATED', 'CANCELLED', 'NO_SHOW'],
  SEATED: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

// ── Query grouping (Prompt 4A) ──
// ACTIVE / HISTORY are *query* groupings, never persisted statuses.
const ACTIVE_STATUSES: ReservationStatus[] = [
  ReservationStatus.PENDING,
  ReservationStatus.CONFIRMED,
  ReservationStatus.SEATED,
];
const HISTORY_STATUSES: ReservationStatus[] = [
  ReservationStatus.COMPLETED,
  ReservationStatus.CANCELLED,
  ReservationStatus.NO_SHOW,
];

// ── Pagination (Prompt 4A) ──
// Bounded server-side pagination so operational/history lists can never
// accumulate unbounded arrays in the browser (the root pile-up cause).
const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

// ── Overdue / Attention policy (Prompt 4A) ──
// MVP default grace window: a PENDING/CONFIRMED reservation is "overdue"
// (and therefore surfaces in the Attention grouping) once its scheduled
// time + this grace has passed and it is neither SEATED nor terminal.
// Overdue NEVER auto-transitions the guest outcome — a Supervisor decides
// Seat / Cancel / No-show. This is the single canonical source for the
// value; future per-org/per-branch configurability is an explicit follow-up.
const OVERDUE_GRACE_MINUTES = 15;

@Injectable()
export class ReservationsService {
  private readonly logger = new Logger(ReservationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    // T16A part 6: names the second person who lets digits already used today through.
    @Optional() private readonly quickPin?: QuickPinService,
  ) {}

  // ── Number Generation ──

  private async generateReservationNumber(branchId: string): Promise<string> {
    return nextNumber(this.prisma, 'reservations', branchId, 'RES');
  }

  // ── Create ──

  /** The branch's own time zone (Africa/Kampala), for its calendar days. */
  private async branchZone(ctx: BranchContext): Promise<string> {
    const b = await this.prisma.branch.findUnique({
      where: { id: ctx.branchId },
      select: { timezone: true },
    });
    return resolveZone(b?.timezone);
  }

  /** The hour the venue's business day ends (5 when unset), as `assertDayOpen` reads it. */
  private async businessDayEndsHour(ctx: BranchContext): Promise<number> {
    const s = await this.prisma.orgSettings.findUnique({
      where: { orgId: ctx.organizationId },
      select: { businessDayEndsHour: true },
    });
    return s?.businessDayEndsHour ?? 5;
  }

  async create(userId: string, ctx: BranchContext, dto: CreateReservationDto, meta: RequestMeta) {
    // A time typed without an offset is a time at the branch, not the server's.
    const zone = await this.branchZone(ctx);
    const reservationAt = parseBranchDateTime(dto.reservationAt, zone);
    // Validate table if provided
    if (dto.tableId) {
      const table = await this.prisma.table.findFirst({
        where: { id: dto.tableId, branchId: ctx.branchId, orgId: ctx.organizationId },
      });
      if (!table) throw new NotFoundException('Table not found in this branch');

      // Check for overlapping reservation on same table
      await this.checkTableConflict(
        ctx.branchId,
        dto.tableId,
        reservationAt,
        dto.expectedDurationMinutes,
      );
    }

    // Numbered by the numeric MAX, retried if two are made at the same instant.
    const reservation = await retryOnUnique(async () => {
      const reservationNumber = await this.generateReservationNumber(ctx.branchId);
      return this.prisma.reservation.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          reservationNumber,
          customerName: dto.customerName,
          customerPhone: dto.customerPhone || null,
          customerEmail: dto.customerEmail || null,
          partySize: dto.partySize,
          reservationAt,
          expectedDurationMinutes: dto.expectedDurationMinutes || null,
          source: (dto.source as ReservationSource) || ReservationSource.MANUAL,
          status: ReservationStatus.PENDING,
          notes: dto.notes || null,
          specialRequests: dto.specialRequests || null,
          tableId: dto.tableId || null,
          depositRequired: dto.depositRequired != null ? new Decimal(dto.depositRequired) : null,
          createdById: userId,
        },
        include: { table: true, deposits: true, events: true },
      });
    });
    const reservationNumber = reservation.reservationNumber;

    // Record creation event
    await this.prisma.reservationEvent.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        reservationId: reservation.id,
        type: ReservationEventType.CREATED,
        actorUserId: userId,
        message: `Reservation ${reservationNumber} created for ${dto.customerName} (party of ${dto.partySize})`,
      },
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'RESERVATION_CREATED',
      entityType: 'Reservation',
      entityId: reservation.id,
      metadata: {
        // This used to omit branchId entirely, making the event structurally
        // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
        // ANDs `metadata.branchId = X-Branch-Id`).
        branchId: ctx.branchId,
        reservationNumber,
        customerName: dto.customerName,
        partySize: dto.partySize,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return reservation;
  }

  // ── Confirm ──

  async confirm(
    id: string,
    userId: string,
    ctx: BranchContext,
    dto: ConfirmReservationDto,
    meta: RequestMeta,
  ) {
    const reservation = await this.findOneOrFail(id, ctx);
    this.assertTransition(reservation.status, ReservationStatus.CONFIRMED);

    const applied = await this.applyGuardedTransition(id, ctx, ReservationStatus.PENDING, {
      status: ReservationStatus.CONFIRMED,
      confirmedAt: new Date(),
      updatedById: userId,
      notes: dto.notes ?? reservation.notes,
    });
    if (!applied) {
      throw new ConflictException('Reservation was modified concurrently; refresh and retry');
    }

    await this.prisma.reservationEvent.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        reservationId: id,
        type: ReservationEventType.CONFIRMED,
        actorUserId: userId,
        message: 'Reservation confirmed',
      },
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'RESERVATION_CONFIRMED',
      entityType: 'Reservation',
      entityId: id,
      metadata: {
        // This used to omit branchId entirely, making the event structurally
        // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
        // ANDs `metadata.branchId = X-Branch-Id`).
        branchId: ctx.branchId,
        reservationNumber: reservation.reservationNumber,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.findOneOrFail(id, ctx);
  }

  // ── Seat ──

  async seat(
    id: string,
    userId: string,
    ctx: BranchContext,
    dto: SeatReservationDto,
    meta: RequestMeta,
  ) {
    const reservation = await this.findOneOrFail(id, ctx);
    this.assertTransition(reservation.status, ReservationStatus.SEATED);

    const seatTableId = dto.tableId || reservation.tableId;
    if (!seatTableId) {
      throw new BadRequestException('A table must be assigned before seating');
    }

    // Validate table belongs to branch
    const table = await this.prisma.table.findFirst({
      where: { id: seatTableId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!table) throw new NotFoundException('Table not found in this branch');

    // The seat and its order are one transaction, so two seats at once leave one
    // order (the loser's order rolls back with its refused transition).
    const { seatedOrderId, applied } = await this.prisma.$transaction(async (tx) => {
      let orderId: string | null = null;
      if (dto.createOrder) {
        // Numbered by the one allocator, under the branch lock.
        const day = await assertDayOpen(tx, ctx, { userId }); // T21A: the day it is here, now
        const order = await tx.order.create({
          data: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            userId,
            tradingDay: day.day,
            tableId: seatTableId,
            orderNumber: await allocateOrderNumber(tx, ctx.branchId),
            serviceType: 'DINE_IN',
            status: 'NEW',
            notes: dto.orderNotes || null,
            // T16A part 4 and 7: the party's size and what it agreed to spend go to the bill.
            guestCount: reservation.partySize,
            agreedSpend: reservation.agreedSpend,
          },
        });
        orderId = order.id;
      }
      const res = await tx.reservation.updateMany({
        where: {
          id,
          branchId: ctx.branchId,
          orgId: ctx.organizationId,
          status: { in: [ReservationStatus.CONFIRMED] },
        },
        data: {
          status: ReservationStatus.SEATED,
          seatedAt: new Date(),
          tableId: seatTableId,
          seatedOrderId: orderId,
          updatedById: userId,
        },
      });
      if (res.count === 0) {
        throw new ConflictException('Reservation was modified concurrently; refresh and retry');
      }
      return { seatedOrderId: orderId, applied: true };
    });
    if (!applied) {
      throw new ConflictException('Reservation was modified concurrently; refresh and retry');
    }

    // Waiter MVP — auto-occupy the table once the party is seated, regardless of
    // whether a linked DINE_IN order was created. updateMany avoids clobbering
    // tables already flipped to OCCUPIED by another flow.
    await this.prisma.table.updateMany({
      where: { id: seatTableId, status: { not: 'OCCUPIED' } },
      data: { status: 'OCCUPIED' },
    });

    await this.prisma.reservationEvent.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        reservationId: id,
        type: ReservationEventType.SEATED,
        actorUserId: userId,
        message: `Party seated at table ${table.label}${seatedOrderId ? ' — order created' : ''}`,
        metadata: seatedOrderId ? { orderId: seatedOrderId } : undefined,
      },
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'RESERVATION_SEATED',
      entityType: 'Reservation',
      entityId: id,
      metadata: {
        // This used to omit branchId entirely, making the event structurally
        // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
        // ANDs `metadata.branchId = X-Branch-Id`).
        branchId: ctx.branchId,
        reservationNumber: reservation.reservationNumber,
        tableId: seatTableId,
        seatedOrderId,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.findOneOrFail(id, ctx);
  }

  // ── Cancel ──

  async cancel(
    id: string,
    userId: string,
    ctx: BranchContext,
    dto: CancelReservationDto,
    meta: RequestMeta,
  ) {
    const reservation = await this.findOneOrFail(id, ctx);
    this.assertTransition(reservation.status, ReservationStatus.CANCELLED);

    const applied = await this.applyGuardedTransition(
      id,
      ctx,
      [ReservationStatus.PENDING, ReservationStatus.CONFIRMED],
      {
        status: ReservationStatus.CANCELLED,
        cancelledAt: new Date(),
        updatedById: userId,
      },
    );
    if (!applied) {
      throw new ConflictException('Reservation was modified concurrently; refresh and retry');
    }

    // Handle deposit outcome
    if (dto.depositOutcome && dto.depositOutcome !== 'NO_DEPOSIT') {
      await this.handleDepositOutcome(id, ctx, dto.depositOutcome);
    }

    await this.prisma.reservationEvent.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        reservationId: id,
        type: ReservationEventType.CANCELLED,
        actorUserId: userId,
        message: `Cancelled: ${dto.reason}`,
        metadata: dto.depositOutcome ? { depositOutcome: dto.depositOutcome } : undefined,
      },
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'RESERVATION_CANCELLED',
      entityType: 'Reservation',
      entityId: id,
      metadata: {
        // This used to omit branchId entirely, making the event structurally
        // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
        // ANDs `metadata.branchId = X-Branch-Id`).
        branchId: ctx.branchId,
        reservationNumber: reservation.reservationNumber,
        reason: dto.reason,
        depositOutcome: dto.depositOutcome,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.findOneOrFail(id, ctx);
  }

  // ── No-Show ──

  async markNoShow(
    id: string,
    userId: string,
    ctx: BranchContext,
    dto: MarkNoShowDto,
    meta: RequestMeta,
  ) {
    const reservation = await this.findOneOrFail(id, ctx);
    this.assertTransition(reservation.status, ReservationStatus.NO_SHOW);

    const applied = await this.applyGuardedTransition(
      id,
      ctx,
      [ReservationStatus.PENDING, ReservationStatus.CONFIRMED],
      {
        status: ReservationStatus.NO_SHOW,
        noShowAt: new Date(),
        updatedById: userId,
      },
    );
    if (!applied) {
      throw new ConflictException('Reservation was modified concurrently; refresh and retry');
    }

    // Handle deposit outcome
    if (dto.depositOutcome && dto.depositOutcome !== 'NO_DEPOSIT') {
      await this.handleDepositOutcome(id, ctx, dto.depositOutcome);
    }

    await this.prisma.reservationEvent.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        reservationId: id,
        type: ReservationEventType.NO_SHOW,
        actorUserId: userId,
        message: dto.reason ? `No-show: ${dto.reason}` : 'Marked as no-show',
        metadata: dto.depositOutcome ? { depositOutcome: dto.depositOutcome } : undefined,
      },
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'RESERVATION_NO_SHOW',
      entityType: 'Reservation',
      entityId: id,
      metadata: {
        // This used to omit branchId entirely, making the event structurally
        // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
        // ANDs `metadata.branchId = X-Branch-Id`).
        branchId: ctx.branchId,
        reservationNumber: reservation.reservationNumber,
        depositOutcome: dto.depositOutcome,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.findOneOrFail(id, ctx);
  }

  // ── Complete (manual, SEATED → COMPLETED) ──

  async complete(
    id: string,
    userId: string,
    ctx: BranchContext,
    dto: CompleteReservationDto,
    meta: RequestMeta,
  ) {
    const reservation = await this.findOneOrFail(id, ctx);

    // Naturally duplicate-safe: an already-COMPLETED reservation returns its
    // canonical state without emitting a second event (idempotent retry).
    if (reservation.status === ReservationStatus.COMPLETED) {
      return reservation;
    }

    // Only SEATED → COMPLETED is permitted; every other source is a conflict.
    this.assertTransition(reservation.status, ReservationStatus.COMPLETED);

    const applied = await this.applyGuardedTransition(id, ctx, ReservationStatus.SEATED, {
      status: ReservationStatus.COMPLETED,
      completedAt: new Date(),
      updatedById: userId,
    });
    if (!applied) {
      // Lost the race — re-read to resolve manual/auto-complete concurrency.
      const fresh = await this.findOneOrFail(id, ctx);
      if (fresh.status === ReservationStatus.COMPLETED) return fresh;
      throw new ConflictException(`Cannot complete reservation in status ${fresh.status}`);
    }

    await this.prisma.reservationEvent.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        reservationId: id,
        type: ReservationEventType.COMPLETED,
        actorUserId: userId,
        message: dto.note ? `Completed: ${dto.note}` : 'Reservation completed',
        metadata: { source: 'manual' },
      },
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'RESERVATION_COMPLETED',
      entityType: 'Reservation',
      entityId: id,
      metadata: {
        // This used to omit branchId entirely, making the event structurally
        // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
        // ANDs `metadata.branchId = X-Branch-Id`).
        branchId: ctx.branchId,
        reservationNumber: reservation.reservationNumber,
        source: 'manual',
        seatedOrderId: reservation.seatedOrderId ?? null,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.findOneOrFail(id, ctx);
  }

  /**
   * Automatic completion driven by the canonical order-close lifecycle.
   * Invoked by OrdersService when an order reaches CLOSED. Idempotent and
   * retry-safe: it only completes a reservation that is explicitly linked
   * via seatedOrderId AND still SEATED, so a duplicate order-close callback
   * or a race with manual completion produces no duplicate event.
   *
   * Returns the completed reservation id, or null when there is nothing to do
   * (no linked SEATED reservation / already terminal / lost the race). Linkage
   * is never inferred from table/guest/date — only the explicit seatedOrderId.
   */
  async completeForClosedOrder(
    orderId: string,
    ctx: BranchContext,
    actorUserId: string,
    meta: RequestMeta = {},
  ): Promise<string | null> {
    const reservation = await this.prisma.reservation.findFirst({
      where: {
        seatedOrderId: orderId,
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
        status: ReservationStatus.SEATED,
      },
      select: { id: true, reservationNumber: true },
    });
    if (!reservation) return null;

    const applied = await this.applyGuardedTransition(
      reservation.id,
      ctx,
      ReservationStatus.SEATED,
      {
        status: ReservationStatus.COMPLETED,
        completedAt: new Date(),
        updatedById: actorUserId,
      },
    );
    if (!applied) return null; // raced with manual completion — no duplicate

    await this.prisma.reservationEvent.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        reservationId: reservation.id,
        type: ReservationEventType.COMPLETED,
        actorUserId,
        message: 'Reservation auto-completed on order close',
        metadata: { source: 'order-close', orderId },
      },
    });

    await this.audit.log({
      actorUserId,
      action: 'RESERVATION_COMPLETED',
      entityType: 'Reservation',
      entityId: reservation.id,
      metadata: {
        // This used to omit branchId entirely, making the event structurally
        // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
        // ANDs `metadata.branchId = X-Branch-Id`).
        branchId: ctx.branchId,
        reservationNumber: reservation.reservationNumber,
        source: 'order-close',
        orderId,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return reservation.id;
  }

  // ── Record Deposit ──

  async recordDeposit(
    reservationId: string,
    userId: string,
    ctx: BranchContext,
    dto: RecordDepositDto,
    meta: RequestMeta,
  ) {
    const reservation = await this.findOneOrFail(reservationId, ctx);

    if (
      reservation.status === ReservationStatus.CANCELLED ||
      reservation.status === ReservationStatus.NO_SHOW
    ) {
      throw new BadRequestException('Cannot record deposit for a cancelled or no-show reservation');
    }

    // T16A part 6 (S-3): a deposit by mobile money keeps its 4 digits, and the same digits pay
    // for one thing a day in the venue unless a named second person lets them through.
    const last4 = dto.last4 ? lastFour(dto.last4) : null;
    let letThroughById: string | null = null;
    if (dto.secondPersonPin) {
      if (!this.quickPin) throw new BadRequestException('A second person cannot be named here');
      letThroughById = await personFromPin(
        this.prisma,
        (b, x) => this.quickPin!.derivePinLookupHash(b, x),
        ctx,
        dto.secondPersonPin,
        userId,
        'DIGITS_LET_THROUGH',
        null,
      );
      if (letThroughById === userId) {
        throw new BadRequestException({
          code: 'SECOND_PERSON_IS_ANOTHER',
          message: 'The second person is someone other than the one taking the money',
        });
      }
    }
    const deposit = await this.prisma.$transaction(async (tx) => {
      const d = await tx.reservationDeposit.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          reservationId,
          amount: new Decimal(dto.amount),
          status: ReservationDepositStatus.RECEIVED,
          method: dto.method || null,
          // The full message reference is not kept when the digits are: only the last four.
          reference: last4 ? `…${last4}` : dto.reference || null,
          paymentId: dto.paymentId || null,
          recordedById: userId,
          notes: dto.notes || null,
        },
      });
      if (last4) {
        await claimDigits(tx, ctx, {
          kind: 'MOBILE',
          last4,
          use: 'DEPOSIT',
          subjectId: d.id,
          subjectLabel: `deposit for booking ${reservation.reservationNumber}`,
          amount: new Decimal(dto.amount),
          network: dto.network ?? null,
          claimedById: userId,
          letThroughById,
        });
      }
      return d;
    });

    await this.prisma.reservationEvent.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        reservationId,
        type: ReservationEventType.DEPOSIT_RECORDED,
        actorUserId: userId,
        message: `Deposit of ${dto.amount} recorded${dto.method ? ` via ${dto.method}` : ''}`,
        metadata: { depositId: deposit.id, amount: dto.amount },
      },
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'RESERVATION_DEPOSIT_RECORDED',
      entityType: 'ReservationDeposit',
      entityId: deposit.id,
      metadata: {
        // This used to omit branchId entirely, making the event structurally
        // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
        // ANDs `metadata.branchId = X-Branch-Id`).
        branchId: ctx.branchId,
        reservationId,
        amount: dto.amount,
        method: dto.method,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return deposit;
  }

  // ── Assign Table ──

  async assignTable(
    id: string,
    userId: string,
    ctx: BranchContext,
    dto: AssignTableDto,
    meta: RequestMeta,
  ) {
    const reservation = await this.findOneOrFail(id, ctx);

    if (
      reservation.status === ReservationStatus.CANCELLED ||
      reservation.status === ReservationStatus.NO_SHOW ||
      reservation.status === ReservationStatus.COMPLETED
    ) {
      throw new BadRequestException('Cannot assign table to a finished reservation');
    }

    const table = await this.prisma.table.findFirst({
      where: { id: dto.tableId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!table) throw new NotFoundException('Table not found in this branch');

    // Check for overlapping reservations on this table
    await this.checkTableConflict(
      ctx.branchId,
      dto.tableId,
      reservation.reservationAt,
      reservation.expectedDurationMinutes,
      id,
    );

    const updated = await this.prisma.reservation.update({
      where: { id },
      data: { tableId: dto.tableId, updatedById: userId },
      include: { table: true, deposits: true, events: true },
    });

    await this.prisma.reservationEvent.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        reservationId: id,
        type: ReservationEventType.TABLE_ASSIGNED,
        actorUserId: userId,
        message: `Table assigned: ${table.label}`,
        metadata: { tableId: dto.tableId },
      },
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'RESERVATION_TABLE_ASSIGNED',
      entityType: 'Reservation',
      entityId: id,
      metadata: {
        // This used to omit branchId entirely, making the event structurally
        // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
        // ANDs `metadata.branchId = X-Branch-Id`).
        branchId: ctx.branchId,
        reservationNumber: reservation.reservationNumber,
        tableId: dto.tableId,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return updated;
  }

  // ── Read ──

  async findById(id: string, ctx: BranchContext) {
    return this.findOneOrFail(id, ctx);
  }

  async list(ctx: BranchContext, query: ListReservationsQueryDto) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = Math.min(
      query.pageSize && query.pageSize > 0 ? query.pageSize : DEFAULT_PAGE_SIZE,
      MAX_PAGE_SIZE,
    );
    const skip = (page - 1) * pageSize;

    const where: any = {
      branchId: ctx.branchId,
      orgId: ctx.organizationId,
    };

    // Scope groups terminal vs. active statuses server-side so history can
    // never leak into the operational queue (and vice versa). An explicit
    // `status` filter always takes precedence and narrows within a scope.
    const scope = query.scope;
    if (query.status) {
      where.status = query.status;
    } else if (scope === 'active') {
      where.status = { in: ACTIVE_STATUSES };
    } else if (scope === 'history') {
      where.status = { in: HISTORY_STATUSES };
    }

    if (query.tableId) where.tableId = query.tableId;

    // Date filtering. `date` = one calendar day at the branch; `from`/`to` = an
    // explicit range. T15 phase 1 (d): the day's edges are the branch's own midnights
    // (Africa/Kampala), not UTC's, so a booking at 01:30 for today lists under today.
    // A `from`/`to` without an offset is a wall-clock time at the branch.
    // J1 (T14 asked): `date` is the branch's business day, which ends at the settings'
    // `businessDayEndsHour` (5 when unset): a booking at 01:30 lists under the night before.
    const zone = await this.branchZone(ctx);
    const endsHour = await this.businessDayEndsHour(ctx);
    if (query.date) {
      where.reservationAt = businessDayRange(query.date, zone, endsHour);
    } else if (query.from || query.to) {
      where.reservationAt = {};
      if (query.from) where.reservationAt.gte = parseBranchDateTime(query.from, zone);
      if (query.to) where.reservationAt.lte = parseBranchDateTime(query.to, zone);
    }

    // Legacy convenience: `upcoming` forces the future PENDING/CONFIRMED window.
    if (query.upcoming) {
      where.reservationAt = { gte: new Date() };
      where.status = { in: [ReservationStatus.PENDING, ReservationStatus.CONFIRMED] };
    }

    // Deterministic ordering: history newest-first, everything else by
    // schedule ascending, with id as a stable tiebreaker for pagination.
    const orderBy =
      scope === 'history'
        ? [{ reservationAt: 'desc' as const }, { id: 'desc' as const }]
        : [{ reservationAt: 'asc' as const }, { id: 'asc' as const }];

    const [rows, total] = await Promise.all([
      this.prisma.reservation.findMany({
        where,
        include: {
          table: true,
          deposits: true,
          seatedOrder: { select: { id: true, orderNumber: true, status: true } },
        },
        orderBy,
        skip,
        take: pageSize,
      }),
      this.prisma.reservation.count({ where }),
    ]);

    // Non-breaking derived Attention signal. `overdue` is derived at read
    // time, never persisted; terminal rows are always overdue:false. Prompt 4B
    // renders the Attention grouping from this without a client-side merge.
    // T15 phase 1 (d), additive: `localDay` = the day the booking lists under. J1: the
    // business day, the same day `?date=` answers with.
    const data = rows.map((r) => ({
      ...r,
      ...this.computeOverdue(r),
      localDay: businessDayAt(r.reservationAt, zone, endsHour),
    }));

    return {
      data,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      scope: scope ?? null,
    };
  }

  async listUpcoming(ctx: BranchContext) {
    const now = new Date();
    return this.prisma.reservation.findMany({
      where: {
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
        reservationAt: { gte: now },
        status: { in: [ReservationStatus.PENDING, ReservationStatus.CONFIRMED] },
      },
      include: { table: true, deposits: true },
      orderBy: { reservationAt: 'asc' },
      take: 50,
    });
  }

  async getDeposits(reservationId: string, ctx: BranchContext) {
    await this.findOneOrFail(reservationId, ctx);
    return this.prisma.reservationDeposit.findMany({
      where: { reservationId, branchId: ctx.branchId },
      orderBy: { recordedAt: 'desc' },
    });
  }

  async getEvents(reservationId: string, ctx: BranchContext) {
    await this.findOneOrFail(reservationId, ctx);
    return this.prisma.reservationEvent.findMany({
      where: { reservationId, branchId: ctx.branchId },
      orderBy: { createdAt: 'asc' },
    });
  }

  // ── Helpers ──

  private async findOneOrFail(id: string, ctx: BranchContext) {
    const reservation = await this.prisma.reservation.findFirst({
      where: { id, branchId: ctx.branchId, orgId: ctx.organizationId },
      include: { table: true, deposits: true, events: true, seatedOrder: true },
    });
    if (!reservation) throw new NotFoundException('Reservation not found');
    return reservation;
  }

  private assertTransition(current: string, target: ReservationStatus) {
    const allowed = VALID_TRANSITIONS[current] || [];
    if (!allowed.includes(target)) {
      throw new ConflictException(`Cannot transition from ${current} to ${target}`);
    }
  }

  /**
   * Atomic, branch-scoped status flip. The `status: from` predicate makes the
   * write a compare-and-set: a concurrent request that already moved the row
   * off `from` updates zero rows, so a stale request can never overwrite a
   * valid later transition and no duplicate lifecycle event is emitted.
   * Returns true when this call is the one that applied the transition.
   */
  private async applyGuardedTransition(
    id: string,
    ctx: BranchContext,
    from: ReservationStatus | ReservationStatus[],
    data: Record<string, unknown>,
  ): Promise<boolean> {
    const fromStatuses = Array.isArray(from) ? from : [from];
    const res = await this.prisma.reservation.updateMany({
      where: {
        id,
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
        status: { in: fromStatuses },
      },
      data,
    });
    return res.count > 0;
  }

  /** Whether a scheduled active reservation has passed its grace window. */
  private computeOverdue(row: { status: string; reservationAt: Date | string }): {
    overdue: boolean;
    overdueByMinutes: number;
  } {
    if (row.status !== ReservationStatus.PENDING && row.status !== ReservationStatus.CONFIRMED) {
      return { overdue: false, overdueByMinutes: 0 };
    }
    const scheduled = new Date(row.reservationAt).getTime();
    const threshold = scheduled + OVERDUE_GRACE_MINUTES * 60 * 1000;
    const now = Date.now();
    if (now <= threshold) return { overdue: false, overdueByMinutes: 0 };
    return { overdue: true, overdueByMinutes: Math.floor((now - scheduled) / 60000) };
  }

  private async checkTableConflict(
    branchId: string,
    tableId: string,
    reservationAt: Date,
    durationMinutes?: number | null,
    excludeId?: string,
  ) {
    const duration = durationMinutes || 120; // default 2 hours
    const start = new Date(reservationAt);
    const end = new Date(start.getTime() + duration * 60 * 1000);

    const where: any = {
      branchId,
      tableId,
      status: {
        in: [ReservationStatus.PENDING, ReservationStatus.CONFIRMED, ReservationStatus.SEATED],
      },
      // Overlaps: existing.start < new.end AND existing.end > new.start
      reservationAt: { lt: end },
    };

    if (excludeId) where.id = { not: excludeId };

    const conflicts = await this.prisma.reservation.findMany({
      where,
      select: { id: true, reservationAt: true, expectedDurationMinutes: true },
    });

    for (const c of conflicts) {
      const cDuration = c.expectedDurationMinutes || 120;
      const cEnd = new Date(c.reservationAt.getTime() + cDuration * 60 * 1000);
      if (cEnd > start) {
        throw new ConflictException('Table has a conflicting reservation in this time window');
      }
    }
  }

  private async handleDepositOutcome(reservationId: string, ctx: BranchContext, outcome: string) {
    const newStatus =
      outcome === 'REFUND' ? ReservationDepositStatus.REFUNDED : ReservationDepositStatus.FORFEITED;

    await this.prisma.reservationDeposit.updateMany({
      where: {
        reservationId,
        branchId: ctx.branchId,
        status: ReservationDepositStatus.RECEIVED,
      },
      data: { status: newStatus },
    });
  }
}
