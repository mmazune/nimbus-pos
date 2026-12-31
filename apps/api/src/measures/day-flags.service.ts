import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DayFlagKind } from '@prisma/client';
import { PrismaService } from '../common/prisma';
import { AuditService } from '../common/audit';

const KINDS = Object.values(DayFlagKind) as string[];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export interface Ctx {
  organizationId: string;
  branchId: string;
}

/**
 * T17 part 4, OM-7: day flags. The national calendar (Uganda's public holidays of 2027 and their
 * eves) is data with no organisation, loaded by the register's migration. A venue's own flag names
 * its organisation (and its branch, or none for every branch). A venue edits the calendar for
 * itself: a national flag a branch puts away gets a put-away row of that branch for that day and kind,
 * and any row of its own for a day and kind (live or put away) wins over the national one. Set and put
 * away by the owner or the manager (`day-flags:write`), each on the trail. Nothing is deleted.
 */
@Injectable()
export class DayFlagsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** The flags in force for the venue's branch on each day of the range. */
  async list(ctx: Ctx, from: string, to: string) {
    if (!DAY.test(from) || !DAY.test(to))
      throw new BadRequestException('Days are written YYYY-MM-DD');
    const rows = await this.prisma.dayFlag.findMany({
      where: {
        businessDay: { gte: from, lte: to },
        OR: [
          { orgId: null },
          { orgId: ctx.organizationId, branchId: null },
          { orgId: ctx.organizationId, branchId: ctx.branchId },
        ],
      },
      orderBy: [{ businessDay: 'asc' }, { kind: 'asc' }],
    });
    const own = new Set(rows.filter((r) => r.orgId).map((r) => `${r.businessDay}|${r.kind}`));
    return rows
      .filter(
        (r) => r.removedAt == null && (r.orgId != null || !own.has(`${r.businessDay}|${r.kind}`)),
      )
      .map((r) => ({
        id: r.id,
        businessDay: r.businessDay,
        kind: r.kind,
        note: r.note,
        whose: r.orgId == null ? 'national calendar' : r.branchId ? 'this branch' : 'every branch',
      }));
  }

  /** The live kinds of each day, for the usual (OM-4): what `list` shows, as a lookup. */
  async kindsOf(orgId: string, branchIds: string[]) {
    const rows = await this.prisma.dayFlag.findMany({
      where: {
        OR: [{ orgId: null }, { orgId, branchId: null }, { orgId, branchId: { in: branchIds } }],
      },
      select: { businessDay: true, kind: true, orgId: true, removedAt: true },
    });
    const own = new Set(rows.filter((r) => r.orgId).map((r) => `${r.businessDay}|${r.kind}`));
    const m = new Map<string, string[]>();
    for (const r of rows) {
      if (r.removedAt != null || (r.orgId == null && own.has(`${r.businessDay}|${r.kind}`)))
        continue;
      m.set(r.businessDay, [...new Set([...(m.get(r.businessDay) ?? []), r.kind])]);
    }
    return (day: string) => m.get(day) ?? [];
  }

  async set(
    ctx: Ctx,
    me: { id: string },
    dto: { businessDay: string; kind: string; note?: string; everyBranch?: boolean },
  ) {
    if (!DAY.test(dto.businessDay ?? ''))
      throw new BadRequestException('The day is written YYYY-MM-DD');
    if (!KINDS.includes(dto.kind))
      throw new BadRequestException(`A flag is one of: ${KINDS.join(', ')}`);
    const branchId = dto.everyBranch ? null : ctx.branchId;
    const live = await this.prisma.dayFlag.findFirst({
      where: {
        orgId: ctx.organizationId,
        branchId,
        businessDay: dto.businessDay,
        kind: dto.kind as DayFlagKind,
        removedAt: null,
      },
    });
    if (live) return live;
    const flag = await this.prisma.dayFlag.create({
      data: {
        orgId: ctx.organizationId,
        branchId,
        businessDay: dto.businessDay,
        kind: dto.kind as DayFlagKind,
        note: dto.note?.slice(0, 200) ?? null,
        setById: me.id,
      },
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'DAY_FLAG_SET',
      entityType: 'DayFlag',
      entityId: flag.id,
      orgId: ctx.organizationId,
      branchId: ctx.branchId,
      metadata: { businessDay: flag.businessDay, kind: flag.kind, everyBranch: branchId == null },
    });
    return flag;
  }

  async putAway(ctx: Ctx, me: { id: string }, id: string) {
    const flag = await this.prisma.dayFlag.findUnique({ where: { id } });
    if (!flag || (flag.orgId != null && flag.orgId !== ctx.organizationId))
      throw new NotFoundException('No such flag');
    if (flag.removedAt) return flag;
    const now = new Date();
    const out =
      flag.orgId == null
        ? // The national calendar is everybody's: this venue keeps its own put-away row instead.
          await this.prisma.dayFlag.create({
            data: {
              orgId: ctx.organizationId,
              branchId: ctx.branchId,
              businessDay: flag.businessDay,
              kind: flag.kind,
              note: flag.note,
              setById: me.id,
              removedAt: now,
              removedById: me.id,
            },
          })
        : await this.prisma.dayFlag.update({
            where: { id },
            data: { removedAt: now, removedById: me.id },
          });
    await this.audit.log({
      actorUserId: me.id,
      action: 'DAY_FLAG_PUT_AWAY',
      entityType: 'DayFlag',
      entityId: out.id,
      orgId: ctx.organizationId,
      branchId: ctx.branchId,
      metadata: {
        branchId: ctx.branchId,
        businessDay: flag.businessDay,
        kind: flag.kind,
        national: flag.orgId == null,
      },
    });
    return out;
  }
}
