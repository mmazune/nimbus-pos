import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StandIn } from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { rightsHere } from '../../common/auth/rights-here';
import { bestLevel } from '../../common/auth/levels';
import { clock } from '../../common/clock';
import { Refused } from './grants.service';
import { RightsLog } from './rights-log';

type Ctx = { organizationId: string; branchId: string };
type Tx = Prisma.TransactionClient;

export const STAND_IN_KEY = 'pos:perm:stand-in:set';

/** The stand-in standing for `coveredUserId` now, if one said yes (RS21). */
export async function standInFor(
  db: Tx | PrismaService,
  ctx: Ctx,
  coveredUserId: string,
  at = clock.now(),
) {
  return (db as Tx).standIn.findFirst({
    where: {
      orgId: ctx.organizationId,
      branchId: ctx.branchId,
      coveredUserId,
      status: 'ACCEPTED',
      fromAt: { lte: at },
      untilAt: { gt: at },
    },
    orderBy: { createdAt: 'desc' },
  });
}

/** RS21: the two people of a stand-in, either way round, now. */
export async function standInPair(
  db: Tx | PrismaService,
  ctx: Ctx,
  a: string,
  b: string,
  at = clock.now(),
) {
  return (db as Tx).standIn.findFirst({
    where: {
      orgId: ctx.organizationId,
      branchId: ctx.branchId,
      status: 'ACCEPTED',
      fromAt: { lte: at },
      untilAt: { gt: at },
      OR: [
        { coveredUserId: a, standInUserId: b },
        { coveredUserId: b, standInUserId: a },
      ],
    },
  });
}

/**
 * T19 part 3 (RS21): someone above both people sets who stands in, with dates; the stand-in says
 * yes. From the yes to the end the stand-in holds the other's rights here, less pay, personal
 * details and giving rights (rights-here, T19-D6). It ends by itself at its end.
 */
@Injectable()
export class StandInsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly log: RightsLog,
  ) {}

  shape(s: StandIn) {
    return {
      id: s.id,
      coveredUserId: s.coveredUserId,
      standInUserId: s.standInUserId,
      fromAt: s.fromAt.toISOString(),
      untilAt: s.untilAt.toISOString(),
      status: s.status === 'ACCEPTED' && s.untilAt <= clock.now() ? 'ENDED' : s.status,
      setById: s.setById,
      why: s.why,
      leftOut: s.leftOut,
      acceptedAt: s.acceptedAt?.toISOString() ?? null,
    };
  }

  async set(
    ctx: Ctx,
    setterId: string,
    dto: {
      coveredUserId: string;
      standInUserId: string;
      fromAt?: string;
      untilAt: string;
      why: string;
      leftOut?: string[];
    },
  ) {
    const from = dto.fromAt ? new Date(dto.fromAt) : clock.now();
    const until = new Date(dto.untilAt);
    if (!dto.untilAt || isNaN(until.getTime()) || until <= from)
      throw new BadRequestException({
        code: 'DATES',
        message: 'A stand-in has a start and an end, the end after the start',
      });
    if (!dto.why?.trim()) throw new BadRequestException({ code: 'WHY', message: 'Say why' });
    if (dto.coveredUserId === dto.standInUserId)
      throw new Refused('SAME_PERSON', 'A person does not stand in for themselves');
    const [setter, covered, sub] = await Promise.all([
      rightsHere(this.prisma, setterId, ctx),
      rightsHere(this.prisma, dto.coveredUserId, ctx),
      rightsHere(this.prisma, dto.standInUserId, ctx),
    ]);
    if (!setter.permissions.includes(STAND_IN_KEY))
      throw new Refused('MAY_NOT_SET', 'You may not set a stand-in');
    const sl = bestLevel(setter.jobRoles);
    if (!(sl < bestLevel(covered.jobRoles) && sl < bestLevel(sub.jobRoles)))
      throw new Refused('LEVEL', 'A stand-in is set by someone above both people (RS21)');
    if (!sub.roles.length) throw new Refused('NOT_HERE', 'The stand-in works at this branch');
    return this.prisma.$transaction(async (tx) => {
      const s = await tx.standIn.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          coveredUserId: dto.coveredUserId,
          standInUserId: dto.standInUserId,
          fromAt: from,
          untilAt: until,
          setById: setterId,
          why: dto.why.trim(),
          leftOut: dto.leftOut ?? [],
        },
      });
      await this.log.write(tx, ctx, {
        what: 'STAND_IN_SET',
        actorId: setterId,
        forUserId: dto.standInUserId,
        after: this.shape(s),
        why: s.why,
      });
      return this.shape(s);
    });
  }

  /** The stand-in says yes (or no). Only the stand-in. */
  async answer(ctx: Ctx, userId: string, id: string, yes: boolean) {
    const s = await this.prisma.standIn.findFirst({
      where: { id, orgId: ctx.organizationId, branchId: ctx.branchId },
    });
    if (!s) throw new NotFoundException('Not found');
    if (s.standInUserId !== userId) throw new Refused('NOT_YOURS', 'Only the stand-in says yes');
    if (s.status !== 'OFFERED') throw new ConflictException(`It is ${s.status}`);
    if (s.untilAt <= clock.now()) throw new ConflictException('It has ended');
    return this.prisma.$transaction(async (tx) => {
      const n = await tx.standIn.updateMany({
        where: { id, status: 'OFFERED' },
        data: yes
          ? { status: 'ACCEPTED', acceptedAt: clock.now() }
          : { status: 'DECLINED', endedAt: clock.now() },
      });
      if (n.count !== 1) throw new ConflictException('Already answered');
      const done = await tx.standIn.findUniqueOrThrow({ where: { id } });
      await this.log.write(tx, ctx, {
        what: yes ? 'STAND_IN_ACCEPTED' : 'STAND_IN_DECLINED',
        actorId: userId,
        forUserId: userId,
        after: this.shape(done),
      });
      return this.shape(done);
    });
  }

  /** Ended early, by the setter, the covered person or anyone who may set one. */
  async end(ctx: Ctx, actorId: string, id: string, why?: string) {
    const s = await this.prisma.standIn.findFirst({
      where: { id, orgId: ctx.organizationId, branchId: ctx.branchId },
    });
    if (!s) throw new NotFoundException('Not found');
    const actor = await rightsHere(this.prisma, actorId, ctx);
    if (
      ![s.setById, s.coveredUserId, s.standInUserId].includes(actorId) &&
      !actor.permissions.includes(STAND_IN_KEY)
    )
      throw new Refused('MAY_NOT_END', 'You may not end this stand-in');
    return this.prisma.$transaction(async (tx) => {
      const n = await tx.standIn.updateMany({
        where: { id, status: { in: ['OFFERED', 'ACCEPTED'] } },
        data: { status: 'ENDED', endedAt: clock.now(), endedById: actorId, endWhy: why ?? null },
      });
      if (n.count !== 1) throw new ConflictException('Already ended');
      const done = await tx.standIn.findUniqueOrThrow({ where: { id } });
      await this.log.write(tx, ctx, {
        what: 'STAND_IN_ENDED',
        actorId,
        forUserId: s.standInUserId,
        before: this.shape(s),
        why: why ?? null,
      });
      return this.shape(done);
    });
  }

  async list(ctx: Ctx) {
    const rows = await this.prisma.standIn.findMany({
      where: { orgId: ctx.organizationId, branchId: ctx.branchId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((s) => this.shape(s));
  }
}
