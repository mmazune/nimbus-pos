import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { clock } from '../../common/clock';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';

type Ctx = { organizationId: string; branchId: string };
type Me = { id: string };
type Tx = Prisma.TransactionClient;

/**
 * T16B part 4: what the kitchen and the floor say to each other about a ticket. One dish up; how
 * many minutes (the floor asks, the station answers); ten minutes more; cook this first, with a
 * reason; the allergy read; an ingredient finished (every dish with it comes off); a dish
 * finished (its unmade lines come off the tickets, their waiters are told).
 */
@Injectable()
export class KitchenActsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly alerts: StaffAlertsService,
  ) {}

  private async ticket(ctx: Ctx, id: string) {
    const t = await this.prisma.kdsTicket.findFirst({
      where: { id, branchId: ctx.branchId },
      include: { order: { select: { id: true, userId: true, orderNumber: true } } },
    });
    if (!t) throw new NotFoundException('No such ticket here');
    return t;
  }

  private async line(ctx: Ctx, ticketId: string, lineId: string) {
    const t = await this.ticket(ctx, ticketId);
    const ti = await this.prisma.kdsTicketItem.findFirst({
      where: { ticketId: t.id, orderItemId: lineId },
    });
    if (!ti) throw new NotFoundException('That dish is not on this ticket');
    return { t, ti };
  }

  /** One dish of a ticket is up (the rest still cooking). */
  async up(ctx: Ctx, me: Me, ticketId: string, lineId: string) {
    const { t } = await this.line(ctx, ticketId, lineId);
    const li = await this.prisma.orderItem.update({
      where: { id: lineId },
      data: { upAt: clock.now(), upById: me.id },
      select: { id: true, upAt: true },
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'KDS_DISH_UP',
      entityType: 'KdsTicket',
      entityId: t.id,
      metadata: { branchId: ctx.branchId, lineId },
    });
    return { ticketId: t.id, lineId: li.id, upAt: li.upAt };
  }

  /** The station read the allergy on this dish. */
  async allergyRead(ctx: Ctx, me: Me, ticketId: string, lineId: string) {
    const { t } = await this.line(ctx, ticketId, lineId);
    const li = await this.prisma.orderItem.update({
      where: { id: lineId },
      data: { allergyReadAt: clock.now(), allergyReadById: me.id },
      select: { id: true, allergyReadAt: true },
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'KDS_ALLERGY_READ',
      entityType: 'KdsTicket',
      entityId: t.id,
      metadata: { branchId: ctx.branchId, lineId },
    });
    return { ticketId: t.id, lineId: li.id, allergyReadAt: li.allergyReadAt };
  }

  /** The floor asks a station how many minutes. */
  async ask(ctx: Ctx, me: Me, ticketId: string) {
    const t = await this.ticket(ctx, ticketId);
    const q = await this.prisma.stationQuestion.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        ticketId: t.id,
        kind: 'HOW_LONG',
        askedById: me.id,
      },
    });
    return this.questionShape(q);
  }

  /** The station answers: so many minutes. The ticket carries the time promised. */
  async answer(ctx: Ctx, me: Me, questionId: string, minutes: number) {
    const q = await this.prisma.stationQuestion.findFirst({
      where: { id: questionId, branchId: ctx.branchId },
    });
    if (!q) throw new NotFoundException('No such question here');
    if (q.answeredAt)
      throw new ConflictException({ code: 'ANSWERED', message: 'Answered already' });
    const now = clock.now();
    const eta = new Date(now.getTime() + minutes * 60_000);
    const [done] = await this.prisma.$transaction([
      this.prisma.stationQuestion.update({
        where: { id: q.id },
        data: { minutes, answer: `${minutes} minutes`, answeredById: me.id, answeredAt: now },
      }),
      this.prisma.kdsTicket.update({ where: { id: q.ticketId }, data: { etaAt: eta } }),
    ]);
    return { ...this.questionShape(done), etaAt: eta };
  }

  /** The station says: ten minutes more (or so many). The floor reads it on the ticket. */
  async more(ctx: Ctx, me: Me, ticketId: string, minutes = 10) {
    const t = await this.ticket(ctx, ticketId);
    const now = clock.now();
    const base = t.etaAt && t.etaAt > now ? t.etaAt : now;
    const eta = new Date(base.getTime() + minutes * 60_000);
    const [q] = await this.prisma.$transaction([
      this.prisma.stationQuestion.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          ticketId: t.id,
          kind: 'MORE',
          minutes,
          answer: `${minutes} minutes more`,
          answeredById: me.id,
          answeredAt: now,
        },
      }),
      this.prisma.kdsTicket.update({ where: { id: t.id }, data: { etaAt: eta } }),
    ]);
    return { ...this.questionShape(q), etaAt: eta };
  }

  /** Cook this ticket first, with a reason. The station sees it at the top of its lane. */
  async first(ctx: Ctx, me: Me, ticketId: string, why: string) {
    const w = why?.trim();
    if (!w) throw new BadRequestException({ code: 'WHY', message: 'Say why it goes first' });
    const t = await this.ticket(ctx, ticketId);
    if (!['QUEUED', 'RECALLED'].includes(t.status))
      throw new ConflictException({
        code: 'NOT_WAITING',
        message: 'Only a ticket still to make goes first',
      });
    const done = await this.prisma.kdsTicket.update({
      where: { id: t.id },
      data: { firstAt: clock.now(), firstById: me.id, firstWhy: w },
    });
    await this.alerts.raise(this.prisma as unknown as Tx, ctx, {
      kind: 'TICKET_FIRST' as any,
      subjectType: 'KdsTicket',
      subjectId: t.id,
      summary: `Order ${t.order.orderNumber}: cook it first (${w})`,
      payload: { ticketId: t.id, orderId: t.orderId, why: w, stationId: t.stationId },
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'KDS_TICKET_FIRST',
      entityType: 'KdsTicket',
      entityId: t.id,
      metadata: { branchId: ctx.branchId, why: w },
    });
    return { id: done.id, firstAt: done.firstAt, why: done.firstWhy };
  }

  /**
   * An ingredient is finished: every dish made with it is sold out for tonight, and each comes
   * off the tickets still to make, its waiter told. A dish finished: the same for that one dish.
   */
  async finished(
    ctx: Ctx,
    me: Me,
    b: { inventoryItemId?: string; menuItemId?: string; why?: string },
  ) {
    let dishIds: string[] = [];
    let what = '';
    if (b.inventoryItemId) {
      const inv = await this.prisma.inventoryItem.findFirst({
        where: { id: b.inventoryItemId, branchId: ctx.branchId },
      });
      if (!inv) throw new NotFoundException('No such stock item here');
      what = inv.name;
      dishIds = [
        ...new Set(
          (
            await this.prisma.recipeIngredient.findMany({
              where: { branchId: ctx.branchId, inventoryItemId: inv.id },
              select: { menuItemId: true },
            })
          ).map((r) => r.menuItemId),
        ),
      ];
    } else if (b.menuItemId) {
      const d = await this.prisma.menuItem.findFirst({
        where: { id: b.menuItemId, branchId: ctx.branchId },
      });
      if (!d) throw new NotFoundException('No such dish here');
      what = d.name;
      dishIds = [d.id];
    } else
      throw new BadRequestException({
        code: 'WHAT',
        message: 'Say which ingredient or dish is finished',
      });
    const now = clock.now();
    const dishes = await this.prisma.menuItem.findMany({
      where: { id: { in: dishIds } },
      select: { id: true, name: true },
    });
    const off = await this.prisma.$transaction(async (tx) => {
      for (const d of dishes)
        await tx.menuItemAvailability.upsert({
          where: { menuItemId: d.id },
          update: { state: 'SOLD_OUT', source: 'MANUAL', since: now, byUserId: me.id },
          create: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            menuItemId: d.id,
            state: 'SOLD_OUT',
            source: 'MANUAL',
            since: now,
            byUserId: me.id,
          },
        });
      // Their lines still to make come off the tickets (the bill keeps them; the waiter voids).
      const lines = await tx.kdsTicketItem.findMany({
        where: {
          voidedAt: null,
          orderItem: { menuItemId: { in: dishIds }, readyAt: null, upAt: null, voidedAt: null },
          ticket: { branchId: ctx.branchId, status: { in: ['QUEUED', 'RECALLED'] } },
        },
        include: {
          orderItem: {
            select: {
              id: true,
              orderId: true,
              order: { select: { userId: true, orderNumber: true } },
              menuItem: { select: { name: true } },
            },
          },
        },
      });
      for (const l of lines)
        await tx.kdsTicketItem.update({ where: { id: l.id }, data: { voidedAt: now } });
      return lines;
    });
    const byOrder = new Map<string, typeof off>();
    for (const l of off)
      byOrder.set(l.orderItem.orderId, [...(byOrder.get(l.orderItem.orderId) ?? []), l]);
    for (const [orderId, ls] of byOrder)
      await this.alerts.raise(this.prisma as unknown as Tx, ctx, {
        kind: 'DISH_FINISHED' as any,
        subjectType: 'Order',
        subjectId: orderId,
        summary: `Order ${ls[0].orderItem.order.orderNumber}: ${[...new Set(ls.map((l) => l.orderItem.menuItem.name))].join(', ')} finished (${what}); tell the table`,
        payload: {
          orderId,
          waiterId: ls[0].orderItem.order.userId,
          lines: ls.map((l) => l.orderItem.id),
          what,
        },
      });
    await this.audit.log({
      actorUserId: me.id,
      action: 'KDS_FINISHED',
      entityType: b.inventoryItemId ? 'InventoryItem' : 'MenuItem',
      entityId: b.inventoryItemId ?? b.menuItemId!,
      metadata: {
        branchId: ctx.branchId,
        dishes: dishIds,
        linesOff: off.length,
        why: b.why ?? null,
      },
    });
    return {
      finished: what,
      dishes: dishes.map((d) => d.name),
      linesOff: off.length,
      waitersTold: byOrder.size,
    };
  }

  /** The questions on a station's tickets, asked and answered. */
  async questions(ctx: Ctx, ticketIds: string[]) {
    const rows = await this.prisma.stationQuestion.findMany({
      where: { branchId: ctx.branchId, ticketId: { in: ticketIds } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((q) => this.questionShape(q));
  }

  private questionShape(q: {
    id: string;
    ticketId: string;
    kind: string;
    askedById: string | null;
    minutes: number | null;
    answer: string | null;
    answeredAt: Date | null;
    createdAt: Date;
  }) {
    return {
      id: q.id,
      ticketId: q.ticketId,
      kind: q.kind,
      askedById: q.askedById,
      minutes: q.minutes,
      answer: q.answer,
      answeredAt: q.answeredAt,
      at: q.createdAt,
    };
  }
}
