import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { dayForWrite, dayHere } from '../../common/day/day-here';

type Ctx = { organizationId: string; branchId: string };
type Me = { id: string };
const ctxOf = (req: Request) => (req as any).branchContext as Ctx;

/**
 * T16A part 10: the waiting list at the door. Name, guests, phone, what they were told, then
 * seated or left. The phone is wiped when the day closes (wipeWaitingPhones, from day-close).
 * Its rights are the booking rights the host holds; none is added.
 */
@Injectable()
export class WaitingListService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async add(ctx: Ctx, me: Me, dto: { name?: string; guests?: number; phone?: string; toldMinutes?: number }) {
    const name = (dto?.name ?? '').trim();
    const guests = Number(dto?.guests);
    const told = Number(dto?.toldMinutes);
    if (!name || name.length > 60) throw new BadRequestException('A name of 1 to 60 letters');
    if (!Number.isInteger(guests) || guests < 1 || guests > 500) throw new BadRequestException('Guests 1 to 500');
    if (!Number.isInteger(told) || told < 0 || told > 600) throw new BadRequestException('Told how long: 0 to 600 minutes');
    const phone = dto?.phone ? String(dto.phone).replace(/[^\d+]/g, '') : null;
    if (phone && !/^\+?\d{9,15}$/.test(phone)) throw new BadRequestException('A phone of 9 to 15 digits');
    const entry = await this.prisma.waitingEntry.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        // T21A part 2: the day asked of the house (a name on the list is an act of the day).
        tradingDay: await dayForWrite(this.prisma, ctx, me.id),
        name,
        guests,
        phone,
        toldMinutes: told,
        addedById: me.id,
      },
    });
    // The audit line carries no name and no phone.
    await this.audit.log({
      actorUserId: me.id,
      action: 'WAITING_ADDED',
      entityType: 'WaitingEntry',
      entityId: entry.id,
      metadata: { branchId: ctx.branchId, guests, toldMinutes: told },
    });
    return entry;
  }

  async list(ctx: Ctx) {
    const day = (await this.prisma.$transaction((tx) => dayHere(tx, ctx, { open: false }))).day;
    const rows = await this.prisma.waitingEntry.findMany({
      where: { branchId: ctx.branchId, tradingDay: day },
      orderBy: { createdAt: 'asc' },
    });
    const now = Date.now();
    return {
      day,
      waiting: rows.map((r) => ({
        ...r,
        waitedMinutes: Math.floor(((r.seatedAt ?? r.leftAt)?.getTime() ?? now) / 60000 - r.createdAt.getTime() / 60000),
      })),
    };
  }

  async done(ctx: Ctx, me: Me, id: string, to: 'SEATED' | 'LEFT', tableId?: string) {
    const now = new Date();
    const claimed = await this.prisma.waitingEntry.updateMany({
      where: { id, branchId: ctx.branchId, status: 'WAITING' },
      data:
        to === 'SEATED'
          ? { status: 'SEATED', seatedAt: now, doneById: me.id, tableId: tableId ?? null }
          : { status: 'LEFT', leftAt: now, doneById: me.id },
    });
    if (claimed.count !== 1) {
      const row = await this.prisma.waitingEntry.findFirst({ where: { id, branchId: ctx.branchId } });
      if (!row) throw new NotFoundException('Not on the waiting list');
      throw new ConflictException({ code: 'WAITING_DONE', message: `Already ${row.status.toLowerCase()}` });
    }
    await this.audit.log({
      actorUserId: me.id,
      action: to === 'SEATED' ? 'WAITING_SEATED' : 'WAITING_LEFT',
      entityType: 'WaitingEntry',
      entityId: id,
      metadata: { branchId: ctx.branchId },
    });
    return this.prisma.waitingEntry.findUniqueOrThrow({ where: { id } });
  }
}

/**
 * Day close: every phone on the list of that day or before is wiped, and whoever was still
 * waiting is marked left. Runs inside the day-close transaction.
 */
export async function wipeWaitingPhones(
  tx: { waitingEntry: PrismaService['waitingEntry'] },
  branchId: string,
  day: string,
  at: Date,
) {
  await tx.waitingEntry.updateMany({
    where: { branchId, status: 'WAITING', OR: [{ tradingDay: null }, { tradingDay: { lte: day } }] },
    data: { status: 'LEFT', leftAt: at },
  });
  const wiped = await tx.waitingEntry.updateMany({
    where: {
      branchId,
      phone: { not: null },
      OR: [{ tradingDay: null }, { tradingDay: { lte: day } }],
    },
    data: { phone: null, phoneWipedAt: at },
  });
  return wiped.count;
}

@Controller('pos/waiting')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class WaitingListController {
  constructor(private readonly svc: WaitingListService) {}

  @Post()
  @Permissions('pos:reservation:create')
  add(@Body() dto: any, @CurrentUser() me: Me, @Req() req: Request) {
    return this.svc.add(ctxOf(req), me, dto);
  }

  @Get()
  @Permissions('pos:reservation:read')
  list(@Req() req: Request) {
    return this.svc.list(ctxOf(req));
  }

  @Post(':id/seated')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:reservation:seat')
  seated(@Param('id') id: string, @Body() dto: { tableId?: string }, @CurrentUser() me: Me, @Req() req: Request) {
    return this.svc.done(ctxOf(req), me, id, 'SEATED', dto?.tableId);
  }

  @Post(':id/left')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:reservation:seat')
  left(@Param('id') id: string, @CurrentUser() me: Me, @Req() req: Request) {
    return this.svc.done(ctxOf(req), me, id, 'LEFT');
  }
}
