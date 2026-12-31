import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { BooksCtx, companyOf } from './company';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';

type Db = Prisma.TransactionClient;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The year of the company that holds a day, made with its twelve months when missing (L1-D5). */
export async function yearFor(db: Db, legalEntityId: string, day: string): Promise<string> {
  const r = await db.$queryRaw<
    { id: string }[]
  >`SELECT l1_year_for(${legalEntityId}, ${day}::date) AS id`;
  return r[0].id;
}

/** Kampala today, as a business date string. */
export function kampalaToday(now = new Date()): string {
  return new Date(now.getTime() + 3 * 3600_000).toISOString().slice(0, 10);
}

/**
 * L1 part 2: years and months. A month is open or locked. Locking is one person's act; opening a
 * locked month again is asked by one person with a reason and done by another (G-10 in the
 * table), and both stay in period_events, which nothing may change.
 */
@Injectable()
export class BooksPeriodsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly alerts: StaffAlertsService,
  ) {}

  private db() {
    return this.prisma as unknown as Db;
  }

  async years(ctx: BooksCtx) {
    const le = await companyOf(this.db(), ctx);
    const years = await this.prisma.fiscalYear.findMany({
      where: { legalEntityId: le },
      orderBy: { startsOn: 'asc' },
      include: {
        periods: {
          orderBy: { number: 'asc' },
          select: {
            id: true,
            name: true,
            number: true,
            startsOn: true,
            endsOn: true,
            status: true,
            lockedAt: true,
            lockedById: true,
          },
        },
      },
    });
    return { legalEntityId: le, years };
  }

  /** Makes (or finds) the year that holds `day`. */
  async makeYear(userId: string, ctx: BooksCtx, day?: string) {
    const d = day ?? kampalaToday();
    if (!DAY.test(d)) throw new BadRequestException('A day is written 2026-11-05');
    const le = await companyOf(this.db(), ctx);
    const before = await this.prisma.fiscalYear.count({ where: { legalEntityId: le } });
    const id = await yearFor(this.db(), le, d);
    const made = (await this.prisma.fiscalYear.count({ where: { legalEntityId: le } })) > before;
    if (made) {
      await this.audit.log({
        action: 'FISCAL_YEAR_MADE',
        actorUserId: userId,
        entityType: 'FiscalYear',
        entityId: id,
        metadata: { orgId: ctx.organizationId, branchId: ctx.branchId, day: d },
      });
    }
    const year = await this.prisma.fiscalYear.findUniqueOrThrow({
      where: { id },
      include: { periods: { orderBy: { number: 'asc' } } },
    });
    return { made, year };
  }

  private async month(tx: Db, ctx: BooksCtx, monthId: string) {
    const le = await companyOf(tx, ctx);
    await tx.$queryRaw`SELECT id FROM fiscal_periods WHERE id = ${monthId} FOR UPDATE`;
    const m = await tx.fiscalPeriod.findFirst({ where: { id: monthId, legalEntityId: le } });
    if (!m) throw new NotFoundException('No such month in the books of this company');
    return m;
  }

  async events(ctx: BooksCtx, monthId: string) {
    const le = await companyOf(this.db(), ctx);
    const m = await this.prisma.fiscalPeriod.findFirst({
      where: { id: monthId, legalEntityId: le },
    });
    if (!m) throw new NotFoundException('No such month in the books of this company');
    const events = await this.prisma.periodEvent.findMany({
      where: { periodId: monthId },
      orderBy: { at: 'asc' },
    });
    return { month: m, events };
  }

  /** Lock a month: nothing dated in it may be written any more (G-3). */
  async lock(userId: string, ctx: BooksCtx, monthId: string, reason?: string) {
    const out = await this.prisma.$transaction(async (tx) => {
      const m = await this.month(tx, ctx, monthId);
      if (m.status === 'LOCKED') throw new ConflictException('This month is already locked');
      const month = await tx.fiscalPeriod.update({
        where: { id: monthId },
        data: { status: 'LOCKED', lockedAt: new Date(), lockedById: userId },
      });
      const event = await tx.periodEvent.create({
        data: {
          orgId: ctx.organizationId,
          periodId: monthId,
          kind: 'LOCKED',
          reason: reason?.trim() || null,
          byId: userId,
        },
      });
      return { month, event };
    });
    await this.audit.log({
      action: 'FISCAL_MONTH_LOCKED',
      actorUserId: userId,
      entityType: 'FiscalPeriod',
      entityId: monthId,
      metadata: { orgId: ctx.organizationId, branchId: ctx.branchId, name: out.month.name },
    });
    return out;
  }

  /** Ask to open a locked month again, with a reason. Another person says yes (reopen). */
  async askReopen(userId: string, ctx: BooksCtx, monthId: string, reason: string) {
    if (!reason?.trim()) throw new BadRequestException('Say why the month must be opened again');
    const out = await this.prisma.$transaction(async (tx) => {
      const m = await this.month(tx, ctx, monthId);
      if (m.status !== 'LOCKED') throw new ConflictException('Only a locked month is opened again');
      const open = await this.openAsk(tx, monthId);
      if (open)
        throw new ConflictException('This month already has an open request to open it again');
      const ask = await tx.periodEvent.create({
        data: {
          orgId: ctx.organizationId,
          periodId: monthId,
          kind: 'REOPEN_ASKED',
          reason: reason.trim(),
          byId: userId,
        },
      });
      // T17 part 0 (d): a second person must answer; those who may are told.
      await this.alerts.raise(tx as any, ctx, {
        kind: 'BOOKS_SECOND_PERSON' as any,
        subjectType: 'FiscalPeriod',
        subjectId: monthId,
        summary: 'A locked month is asked to be opened again; a second person answers',
        payload: { askId: ask.id },
      });
      return ask;
    });
    await this.audit.log({
      action: 'FISCAL_MONTH_REOPEN_ASKED',
      actorUserId: userId,
      entityType: 'FiscalPeriod',
      entityId: monthId,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        reason: reason.trim(),
        askId: out.id,
      },
    });
    return out;
  }

  private async openAsk(tx: Db, monthId: string) {
    const asks = await tx.periodEvent.findMany({
      where: { periodId: monthId, kind: 'REOPEN_ASKED', answeredBy: null },
      orderBy: { at: 'desc' },
    });
    return asks[0] ?? null;
  }

  /** The second person says yes: the month is open again, and the ask's reason stays with it. */
  async reopen(userId: string, ctx: BooksCtx, monthId: string) {
    const out = await this.prisma.$transaction(async (tx) => {
      const m = await this.month(tx, ctx, monthId);
      if (m.status !== 'LOCKED') throw new ConflictException('Only a locked month is opened again');
      const ask = await this.openAsk(tx, monthId);
      if (!ask)
        throw new ConflictException(
          'Nobody has asked, with a reason, for this month to be opened again',
        );
      if (ask.byId === userId) {
        throw new ConflictException({
          code: 'SAME_PERSON',
          message: 'A month is opened again by a second person, not by the one who asked',
        });
      }
      const month = await tx.fiscalPeriod.update({
        where: { id: monthId },
        data: { status: 'OPEN', lockedAt: null, lockedById: null },
      });
      const event = await tx.periodEvent.create({
        data: {
          orgId: ctx.organizationId,
          periodId: monthId,
          kind: 'REOPENED',
          reason: ask.reason,
          byId: ask.byId,
          approvedById: userId,
          answersId: ask.id,
        },
      });
      await this.alerts.clear(tx as any, ctx, 'BOOKS_SECOND_PERSON' as any, 'FiscalPeriod', monthId, 'answered');
      return { month, event };
    });
    await this.audit.log({
      action: 'FISCAL_MONTH_REOPENED',
      actorUserId: userId,
      entityType: 'FiscalPeriod',
      entityId: monthId,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        askedBy: out.event.byId,
        reason: out.event.reason,
      },
    });
    return out;
  }
}
