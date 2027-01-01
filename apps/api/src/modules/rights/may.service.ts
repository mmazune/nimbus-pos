import { Injectable } from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../../common/prisma';
import { rightsHere } from '../../common/auth/rights-here';
import { bestLevel } from '../../common/auth/levels';
import { LimitCode, defaults } from '../../common/auth/limits';
import { onShift, tillHeld } from '../../common/auth/on-shift';
import { dayHere } from '../../common/day/day-here';
import { Refused } from './grants.service';

type Ctx = { organizationId: string; branchId: string };
export const READ_KEY = 'pos:perm:rights:read';

/** The asks that carry an amount against an evening limit, by the key that makes them. */
const ASK_OF: Record<string, { kind: 'DISCOUNT' | 'VOID_LINE'; limit: LimitCode }> = {
  'pos:discount:request': { kind: 'DISCOUNT', limit: 'GIVE_AWAY' },
  'pos:discount:approve': { kind: 'DISCOUNT', limit: 'GIVE_AWAY' },
  'pos:order:item:void': { kind: 'VOID_LINE', limit: 'TAKE_OFF' },
};
const SETTING: Record<LimitCode, string> = {
  GIVE_AWAY: 'giveAwayEveningLimit',
  TAKE_OFF: 'takeOffEveningLimit',
  ACT_ALONE: 'actAloneEveningLimit',
  PAY_OUT_ONE_NAME: 'payOutOneNameEveningLimit',
  ANSWER: 'answerEveningLimit',
};

/**
 * T19 part 8: "May I?" (go / ask, and who / no, and why), a person's rights each with where it
 * came from (RS25), and the rights log. All read from the one resolver.
 */
@Injectable()
export class MayService {
  constructor(private readonly prisma: PrismaService) {}

  private async names(ids: string[]) {
    const us = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, firstName: true, displayName: true },
    });
    const by = new Map(us.map((u) => [u.id, u.displayName || u.firstName || 'someone']));
    return (id: string | null | undefined) => (id ? (by.get(id) ?? 'someone') : null);
  }

  async may(ctx: Ctx, userId: string, q: { key: string; amount?: string }) {
    const here = await rightsHere(this.prisma, userId, ctx);
    if (here.stopped)
      return { answer: 'no', why: 'You are stopped here: your rights are off', code: here.stopped };
    if (!here.permissions.includes(q.key)) {
      const r = here.removed.find((x) => x.key === q.key);
      if (r) {
        const n = await this.names([r.givenById]);
        return {
          answer: 'no',
          why: `Removed by ${n(r.givenById)}${r.untilAt ? ` until ${r.untilAt}` : ''}`,
          code: 'REMOVED',
        };
      }
      return { answer: 'no', why: 'You do not hold this right here', code: 'NOT_HELD' };
    }
    const ask = ASK_OF[q.key];
    const level = bestLevel(here.jobRoles);
    if (!ask || !q.amount || level < 2)
      return { answer: 'go', from: here.sources.filter((s) => s.key === q.key) };
    const amount = new Decimal(q.amount);
    const s = await this.prisma.orgSettings.findUnique({ where: { orgId: ctx.organizationId } });
    const limit = new Decimal(((s as any)?.[SETTING[ask.limit]] ?? defaults[ask.limit]).toString());
    // T21A 0d: the same evening the limit itself counts in (limits.ts asks the day the same way).
    const day = (await this.prisma.$transaction((tx) => dayHere(tx, ctx, { userId, open: false }))).day;
    const [row] = await this.prisma.$queryRaw<{ s: string }[]>`
      SELECT COALESCE(sum(amount), 0)::text AS s FROM limit_uses
       WHERE branch_id = ${ctx.branchId} AND user_id = ${userId} AND code = ${ask.limit} AND business_day = ${day}`;
    const left = limit.sub(new Decimal(row.s));
    const till = level === 3 ? await tillHeld(this.prisma, ctx, userId) : null;
    if (level === 3 && amount.lte(left) && !till)
      return { answer: 'go', limitLeft: left.toFixed(2) };
    // Above her limit, or holding a till (S-16): the manager, or his stand-in when he is away.
    const who = await this.answerers(ctx, userId, 'MANAGER');
    return {
      answer: 'ask',
      who,
      limitLeft: left.toFixed(2),
      why: till ? 'You hold a till: the manager answers (S-16)' : 'Above your evening limit (S-15)',
    };
  }

  /** The people who would answer an ask of this level now, here (on shift, not the asker). */
  async answerers(ctx: Ctx, askerId: string, level: 'SUPERVISOR' | 'MANAGER') {
    const key = level === 'MANAGER' ? 'pos:approvals:answer-manager' : 'pos:approvals:answer';
    // Everyone who belongs here, then the same "on shift" the answer itself checks (T19-D17).
    const members = await this.prisma.membership.findMany({
      where: {
        organizationId: ctx.organizationId,
        branchId: ctx.branchId,
        status: 'ACTIVE',
        NOT: { userId: askerId },
      },
      select: { userId: true },
    });
    const out: { userId: string; name: string | null; via: string }[] = [];
    const ids: string[] = [];
    for (const id of [...new Set(members.map((m) => m.userId))])
      if (await onShift(this.prisma, ctx, id)) ids.push(id);
    const n = await this.names(ids);
    for (const id of ids) {
      const r = await rightsHere(this.prisma, id, ctx);
      const src = r.sources.find((s) => s.key === key);
      if (!src) continue;
      if (
        level === 'SUPERVISOR' &&
        bestLevel(r.jobRoles) === 3 &&
        (await tillHeld(this.prisma, ctx, id))
      )
        continue;
      out.push({
        userId: id,
        name: n(id),
        via: src.from === 'STAND_IN' ? 'stand-in' : src.from.toLowerCase(),
      });
    }
    return out;
  }

  /** RS25: a person's rights here, each with where it came from. Oneself, or someone below. */
  async personRights(ctx: Ctx, viewerId: string, userId: string) {
    if (viewerId !== userId) {
      const v = await rightsHere(this.prisma, viewerId, ctx);
      const p = await rightsHere(this.prisma, userId, ctx);
      if (!v.permissions.includes(READ_KEY) || !(bestLevel(v.jobRoles) < bestLevel(p.jobRoles)))
        throw new Refused('MAY_NOT', 'You see the rights of people below you only (RS12)');
    }
    const r = await rightsHere(this.prisma, userId, ctx);
    const n = await this.names([
      ...r.sources.map((s) => s.givenById ?? s.standInForId ?? '').filter(Boolean),
      ...r.removed.map((x) => x.givenById),
    ]);
    const chip = (s: (typeof r.sources)[number]) =>
      s.from === 'ROLE'
        ? `Role: ${s.roleName}`
        : s.from === 'EXTRA'
          ? `Extra from ${n(s.givenById)}${s.untilAt ? `, until ${s.untilAt}` : ''}`
          : `For ${n(s.standInForId)}, until ${s.untilAt}`;
    const byKey = new Map<string, string[]>();
    for (const s of r.sources) byKey.set(s.key, [...(byKey.get(s.key) ?? []), chip(s)]);
    return {
      userId,
      stopped: r.stopped ?? null,
      roles: r.roles.map((x) => ({ id: x.id, name: x.name, jobRole: x.jobRole })),
      rights: r.permissions.map((k) => ({ key: k, from: byKey.get(k) ?? [] })),
      removed: r.removed.map((x) => ({
        key: x.key,
        from: `Removed by ${n(x.givenById)}`,
        untilAt: x.untilAt,
      })),
    };
  }

  /** The rights log (append-only), newest first. Oneself, or for someone who may read rights. */
  async log(ctx: Ctx, viewerId: string, q: { userId?: string; take?: number }) {
    const v = await rightsHere(this.prisma, viewerId, ctx);
    const all = v.permissions.includes(READ_KEY);
    if (!all && q.userId && q.userId !== viewerId)
      throw new Refused('MAY_NOT', 'You see your own lines only');
    const rows = await this.prisma.rightsChange.findMany({
      where: {
        orgId: ctx.organizationId,
        AND: [
          { OR: [{ branchId: ctx.branchId }, { branchId: null }] },
          all
            ? q.userId
              ? { forUserId: q.userId }
              : {}
            : { OR: [{ forUserId: viewerId }, { actorId: viewerId }] },
        ],
      },
      orderBy: { at: 'desc' },
      take: Math.min(q.take ?? 100, 500),
    });
    return { data: rows, total: rows.length };
  }
}
