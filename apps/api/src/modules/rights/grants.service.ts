import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { PersonGrant, Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { rightsHere, RightsAnswer } from '../../common/auth/rights-here';
import { clock } from '../../common/clock';
import { bestLevel, longestTimedMs, WALLED } from '../../common/auth/levels';
import { isClass, needsSecondPerson } from '../../common/auth/rights-classes';
import { ApprovalRequestsService } from '../approval-requests/approval-requests.service';
import { RightsLog } from './rights-log';

type Ctx = { organizationId: string; branchId: string };
type Tx = Prisma.TransactionClient;
type Db = Tx | PrismaService;

export const GRANT_KEY = 'pos:perm:person:grant';
export const TEMP_GRANT_KEY = 'pos:perm:temporary:grant';
/** RS27: the rights that keep a business run; the last owner is never stripped of them. */
const KEEPS_IT_RUN = [
  'pos:perm:person:grant',
  'identity:user:write',
  'tenancy:membership:manage',
  'pos:people:stop',
];

export interface GiveDto {
  key: string;
  effect?: 'ADD' | 'REMOVE';
  limitAmount?: string | number | null;
  limitPer?: 'ACT' | 'EVENING' | null;
  fromAt?: string | null;
  untilAt?: string | null;
  /** RS20: no end must be chosen on purpose. */
  noEnd?: boolean;
  why: string;
  /** RS16: the owner marks what a manager may pass on. */
  mayPassOn?: boolean;
  /** RS17: the owner alone, with nobody else who could be the second person. */
  ownerAlone?: boolean;
  /** T16B part 1 (V3-104): the owner has read what a right over a wall opens. */
  sure?: boolean;
}

/** Two duties that must be kept apart (RS17, B-RGT-011): named before the save. */
export const APART: { a: string[]; b: string[]; says: string }[] = [
  {
    a: ['pos:purchasing:write', 'pos:purchasing:order:create', 'pos:purchasing:create'],
    b: ['pos:delivery:receive', 'pos:delivery:sign'],
    says: 'The same person would order goods and sign for them',
  },
  {
    a: ['pos:inventory:count', 'pos:stock:count'],
    b: ['pos:inventory:count:approve', 'pos:stock:count:approve', 'pos:inventory:adjust'],
    says: 'The same person would count the stock and accept the count',
  },
  {
    a: [
      'accounting:accounts:edit',
      'accounting:months:lock',
      'accounting:opening:write',
      'accounting:years:write',
      'pos:accounting:journals:create',
    ],
    b: ['pos:till:open', 'pos:payment:create'],
    says: 'The same person would keep the books and hold the cash (S-45)',
  },
];

export class Refused extends ForbiddenException {
  constructor(code: string, message: string) {
    super({ code, message });
  }
}

/**
 * T19 parts 1 to 3: extras and removals for one person, and the rules that stop a giver from
 * giving too much (RS12 to RS20, RS7, R14, RS10, RS27). Every give, wait, refusal and take-back
 * is a line in the rights log, in the same transaction.
 */
@Injectable()
export class GrantsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly approvals: ApprovalRequestsService,
    private readonly log: RightsLog,
  ) {}

  onModuleInit() {
    // RS17: a sensitive grant waits for a second person, through the one way to ask.
    this.approvals.registerEffect('GRANT', {
      stale: async (tx, req) => {
        const g = await tx.personGrant.findUnique({ where: { id: req.subjectId } });
        return g && g.status === 'WAITING' ? null : 'the right is no longer waiting';
      },
      approve: async (tx, req, approverId) => {
        const g = await tx.personGrant.findUniqueOrThrow({ where: { id: req.subjectId } });
        if (approverId === g.givenById || approverId === g.userId)
          throw new Refused(
            'SECOND_PERSON',
            'The second person is neither the giver nor the receiver (RS17)',
          );
        const done = await tx.personGrant.update({
          where: { id: g.id },
          data: { status: 'ACTIVE', secondById: approverId, secondAt: clock.now() },
        });
        await this.log.write(
          tx,
          { organizationId: g.orgId, branchId: g.branchId },
          {
            what: 'GRANT_GIVEN',
            actorId: g.givenById,
            forUserId: g.userId,
            secondById: approverId,
            after: this.shape(done),
            why: g.why,
          },
        );
      },
      decline: async (tx, req, approverId) => {
        const g = await tx.personGrant.update({
          where: { id: req.subjectId },
          data: { status: 'REFUSED', endedAt: clock.now(), endedById: approverId },
        });
        await this.log.write(
          tx,
          { organizationId: g.orgId, branchId: g.branchId },
          {
            what: 'GRANT_REFUSED',
            actorId: approverId,
            forUserId: g.userId,
            before: this.shape(g),
            why: req.decisionNote ?? null,
          },
        );
      },
    });
  }

  shape(g: PersonGrant) {
    return {
      id: g.id,
      userId: g.userId,
      key: g.key,
      effect: g.effect,
      limitAmount: g.limitAmount?.toFixed(2) ?? null,
      limitPer: g.limitPer,
      fromAt: g.fromAt.toISOString(),
      untilAt: g.untilAt?.toISOString() ?? null,
      status: g.status,
      givenById: g.givenById,
      secondById: g.secondById,
      why: g.why,
      mayPassOn: g.mayPassOn,
    };
  }

  /** B-RGT-011: the duties this would put in one pair of hands, named before the save. */
  async clashes(ctx: Ctx, userId: string, keys: string[], db: Db = this.prisma) {
    const have = new Set((await rightsHere(db, userId, ctx)).permissions);
    const after = new Set([...have, ...keys]);
    const out: { says: string; keys: string[] }[] = [];
    for (const p of APART) {
      const a = p.a.filter((k) => after.has(k));
      const b = p.b.filter((k) => after.has(k));
      const newHere = keys.some((k) => p.a.includes(k) || p.b.includes(k));
      if (a.length && b.length && newHere) out.push({ says: p.says, keys: [...a, ...b] });
    }
    return out;
  }

  /**
   * The rules of part 2. Throws the first that refuses, with a plain reason and a code; the
   * caller logs the refusal (RS15: the attempt is logged).
   */
  async check(
    db: Db,
    ctx: Ctx,
    giverId: string,
    userId: string,
    dto: GiveDto,
    at = clock.now(),
  ): Promise<{
    giver: RightsAnswer;
    receiver: RightsAnswer;
    until: Date | null;
    from: Date;
    overWall: { code: string; message: string } | null;
  }> {
    const key = dto.key;
    // A right with a row (rights.ts: the seed and the migrations make one per key that has one).
    const right = await (db as Tx).permission.findUnique({
      where: { action: key },
      select: { id: true },
    });
    if (!right) throw new Refused('UNKNOWN_RIGHT', `${key} is not a right anybody can hold`);
    if (isClass(key, 'nimbus'))
      throw new Refused('NOT_GIVEN', 'Nobody at a venue can hold this right');
    if (giverId === userId)
      throw new Refused('TO_ONESELF', 'Nobody gives a right to themselves (RS15)');
    if (!dto.why?.trim()) throw new BadRequestException({ code: 'WHY', message: 'Say why' });
    const [giver, receiver] = await Promise.all([
      rightsHere(db, giverId, ctx, { at }),
      rightsHere(db, userId, ctx, { at }),
    ]);
    const gl = bestLevel(giver.jobRoles);
    const rl = bestLevel(receiver.jobRoles);
    // T16B part 1 (V3-104): the owner gives any right to anybody below her. A wall (RS7, pay to a
    // manager or below the owner, an owner's act) is not a refusal for her: the answer says what
    // it opens and waits for `sure`. Below the owner every wall stays a refusal, as T19 built it.
    let overWall: { code: string; message: string } | null = null;
    const wall = (code: string, message: string) => {
      if (gl === 0 && dto.effect !== 'REMOVE') {
        overWall = overWall ?? { code, message };
        return;
      }
      throw new Refused(code, message);
    };
    if (isClass(key, 'owner'))
      wall('OWNER_ONLY', "This is one of the owner's own acts: it cannot be given (RS10)");
    if (!(gl < rl))
      throw new Refused('LEVEL', 'You give rights only to people below your own level (RS12)');
    const from = dto.fromAt ? new Date(dto.fromAt) : at;
    const until = dto.untilAt ? new Date(dto.untilAt) : null;
    if (until && until <= from)
      throw new BadRequestException({ code: 'DATES', message: 'The end comes after the start' });
    if (!until && !dto.noEnd)
      throw new BadRequestException({
        code: 'END_DATE',
        message: 'Choose an end, or "no end" on purpose (RS20)',
      });
    const full = giver.permissions.includes(GRANT_KEY);
    if (!full && !giver.permissions.includes(TEMP_GRANT_KEY))
      throw new Refused('MAY_NOT_GIVE', 'You may not give rights here');
    if (!full && (!until || rl < 4 || dto.effect === 'REMOVE'))
      throw new Refused('TIMED_ONLY', 'A supervisor gives only timed rights, to the floor (RS16)');
    const longest = longestTimedMs(gl);
    if (until && longest != null && until.getTime() - from.getTime() > longest)
      throw new Refused(
        'TOO_LONG',
        `A timed right from you lasts ${Math.round(longest / 3600_000)} hours at most (RS20)`,
      );
    if (!until && gl > 1)
      throw new Refused('NO_END', 'Only a manager or the owner gives a right with no end');

    if (dto.effect !== 'REMOVE') {
      // RS13: held here today; RS16: not one got for a time, as a stand-in, or not marked to pass on.
      const own = giver.sources.filter((s) => s.key === key);
      if (!own.length)
        throw new Refused('NOT_HELD', 'You can only give a right you hold here today (RS13)');
      const passable = own.filter(
        (s) => s.from === 'ROLE' || (s.from === 'EXTRA' && s.mayPassOn && !s.untilAt),
      );
      if (!passable.length)
        throw new Refused(
          'NOT_PASSED_ON',
          'A right you got for a time or as a stand-in is not passed on (RS16)',
        );
      // RS14: the giver's own limit and end are the ceiling.
      const limits = passable.map((s) => (s.limitAmount ? new Decimal(s.limitAmount) : null));
      if (limits.length && limits.every((x) => x)) {
        const ceiling = Decimal.max(...(limits as Decimal[]));
        if (dto.limitAmount == null || new Decimal(dto.limitAmount).gt(ceiling))
          throw new Refused(
            'OVER_OWN_LIMIT',
            `Your own limit for this is ${ceiling.toFixed(0)} (RS14)`,
          );
      }
      const ends = passable.map((s) => (s.untilAt ? new Date(s.untilAt) : null));
      if (ends.length && ends.every((u) => u)) {
        const latest = new Date(Math.max(...ends.map((u) => u!.getTime())));
        if (!until || until > latest)
          throw new Refused(
            'LONGER_THAN_YOURS',
            `You hold this until ${latest.toISOString()} (RS14)`,
          );
      }
      // RS7: the floor's wall.
      const walled =
        receiver.jobRoles.length > 0 && receiver.jobRoles.every((r) => WALLED.includes(r));
      if (walled && (isClass(key, 'buying') || isClass(key, 'ledger')))
        wall(
          'RS7_WALL',
          'Waiters, cashiers and supervisors never hold buying, supplier, invoice or ledger rights (RS7)',
        );
      // R14: pay never to a manager, never below the owner.
      if (isClass(key, 'pay') && receiver.jobRoles.includes('MANAGER'))
        wall('PAY_TO_MANAGER', 'A manager never holds pay (R14)');
      else if (isClass(key, 'pay') && rl > 0)
        wall('PAY_BELOW_OWNER', 'Pay is never given below the owner (R14)');
      if (dto.mayPassOn && gl !== 0)
        throw new Refused('PASS_ON_OWNER', 'Only the owner marks a right to be passed on (RS16)');
      // What the owner gives over a wall is never passed on: the wall stays for everybody else.
      if (overWall && dto.mayPassOn)
        throw new Refused('PASS_ON_WALL', 'A right given over a wall is not passed on (V3-104)');
    } else {
      // A removal: the giver must hold the right too, so nobody strips what they could not give.
      if (!giver.permissions.includes(key))
        throw new Refused('NOT_HELD', 'You can only take away a right you hold here today');
      await this.assertNotLastOwner(db, ctx, userId, key);
    }
    return { giver, receiver, until, from, overWall };
  }

  /** T16B part 1: the one sentence the owner reads before a right goes over a wall. */
  async wallSentence(
    ctx: Ctx,
    key: string,
    people: { userId?: string; roleName?: string; count: number },
    wall: { code: string; message: string },
  ) {
    const p = await this.prisma.permission.findUnique({
      where: { action: key },
      select: { description: true },
    });
    const opens = (p?.description ?? key).split(' — ')[0];
    const who = people.userId
      ? ((
          await this.prisma.user.findUnique({
            where: { id: people.userId },
            select: { firstName: true, displayName: true },
          })
        )?.firstName ?? 'this person')
      : `everybody who is ${people.roleName ?? 'in this role'}`;
    const n = people.count === 1 ? '1 person' : `${people.count} people`;
    return {
      code: 'SURE',
      wall: wall.code,
      opens,
      people: people.count,
      message: `Over a wall (${wall.message}): this lets ${who} ${opens.charAt(0).toLowerCase()}${opens.slice(1)} — ${n}. Send sure: true to give it.`,
    };
  }

  /** Gives an extra or a removal. Sensitive ones wait for a second person (RS17). */
  async give(ctx: Ctx, giverId: string, userId: string, dto: GiveDto) {
    const at = clock.now();
    let checked: Awaited<ReturnType<GrantsService['check']>>;
    try {
      checked = await this.check(this.prisma, ctx, giverId, userId, dto, at);
    } catch (e) {
      await this.refused(ctx, giverId, userId, dto, e);
      throw e;
    }
    // T16B part 1 (V3-104): over a wall the owner reads one sentence first and answers `sure`.
    const overWall = checked.overWall;
    if (overWall && !dto.sure) {
      throw new ConflictException(
        await this.wallSentence(ctx, dto.key, { userId, count: 1 }, overWall),
      );
    }
    const clash = dto.effect === 'REMOVE' ? [] : await this.clashes(ctx, userId, [dto.key]);
    // Over a wall it is the owner's own act, written with her name: no second person waits.
    const second = dto.effect !== 'REMOVE' && needsSecondPerson(dto.key) && !overWall;
    const gl = bestLevel(checked.giver.jobRoles);
    const alone = second && gl === 0 && !!dto.ownerAlone;
    if (alone && (await this.secondPeople(ctx, giverId, userId)).length > 0)
      throw new Refused(
        'SECOND_PERSON_EXISTS',
        'Somebody else can be the second person: ask them (RS17)',
      );
    const g = await this.prisma.$transaction(async (tx) => {
      const g = await tx.personGrant.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          userId,
          key: dto.key,
          effect: dto.effect ?? 'ADD',
          limitAmount: dto.limitAmount != null ? new Decimal(dto.limitAmount) : null,
          limitPer: dto.limitPer ?? null,
          fromAt: checked.from,
          untilAt: checked.until,
          givenById: giverId,
          why: dto.why.trim(),
          status: second && !alone ? 'WAITING' : 'ACTIVE',
          mayPassOn: !!dto.mayPassOn,
        },
      });
      if (second && !alone) {
        const req = await this.approvals.open(tx, ctx, {
          kind: 'GRANT',
          level: 'MANAGER',
          subjectType: 'PersonGrant',
          subjectId: g.id,
          summary: `${dto.key} for a person, from a giver: waits for a second person`,
          payload: { grantId: g.id, key: dto.key, userId } as Prisma.InputJsonValue,
          requestedById: giverId,
        });
        await tx.personGrant.update({ where: { id: g.id }, data: { approvalId: req.id } });
      }
      await this.log.write(tx, ctx, {
        what: second && !alone ? 'GRANT_WAITING' : 'GRANT_GIVEN',
        actorId: giverId,
        forUserId: userId,
        after: {
          ...this.shape(g),
          clashes: clash,
          ownerActedAlone: alone || undefined,
          overWall: overWall ? (overWall as { code: string }).code : undefined,
        },
        why: g.why,
      });
      if (overWall) {
        // Told to whoever it touches: the person, and the managers and owners of the house.
        await tx.$executeRaw`
          INSERT INTO "staff_alerts" ("id","org_id","branch_id","kind","subject_type","subject_id",
                                      "state","summary","payload","raised_at")
          VALUES (${`cwall${g.id}`}, ${ctx.organizationId}, ${ctx.branchId},
                  'RIGHT_OVER_WALL'::"StaffAlertKind", 'PersonGrant', ${g.id}, 'OPEN',
                  ${`The owner gave ${dto.key} over a wall (${(overWall as { code: string }).code})`},
                  ${JSON.stringify({ userId, key: dto.key, wall: (overWall as { code: string }).code })}::jsonb,
                  (now() AT TIME ZONE 'UTC'))
          ON CONFLICT DO NOTHING`;
      }
      return tx.personGrant.findUniqueOrThrow({ where: { id: g.id } });
    });
    if (overWall) {
      await this.audit.log({
        actorUserId: giverId,
        action: 'RIGHT_GIVEN_OVER_WALL',
        entityType: 'PersonGrant',
        entityId: g.id,
        metadata: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          key: g.key,
          userId,
          wall: (overWall as { code: string }).code,
        },
      });
    }
    if (alone) {
      await this.audit.log({
        actorUserId: giverId,
        action: 'OWNER_ACTED_ALONE',
        entityType: 'PersonGrant',
        entityId: g.id,
        metadata: { orgId: ctx.organizationId, branchId: ctx.branchId, what: 'grant', key: g.key },
      });
    }
    return { ...this.shape(g), clashes: clash, ownerActedAlone: alone };
  }

  /** People who could be the second person: may answer at manager level, neither giver nor receiver. */
  private async secondPeople(ctx: Ctx, giverId: string, userId: string) {
    const ms = await this.prisma.membership.findMany({
      where: {
        branchId: ctx.branchId,
        status: 'ACTIVE',
        NOT: { userId: { in: [giverId, userId] } },
      },
      select: { userId: true },
    });
    const out: string[] = [];
    for (const m of ms) {
      const r = await rightsHere(this.prisma, m.userId, ctx);
      if (r.permissions.includes('pos:approvals:answer-manager')) out.push(m.userId);
    }
    return out;
  }

  /** Takes back an extra or a removal. Whoever holds the giving right and stands above the person. */
  async takeBack(ctx: Ctx, actorId: string, grantId: string, why: string) {
    const g = await this.prisma.personGrant.findFirst({
      where: { id: grantId, orgId: ctx.organizationId, branchId: ctx.branchId },
    });
    if (!g) throw new NotFoundException('Not found');
    if (g.status !== 'ACTIVE' && g.status !== 'WAITING')
      throw new ConflictException(`It is ${g.status}`);
    const [actor, person] = await Promise.all([
      rightsHere(this.prisma, actorId, ctx),
      rightsHere(this.prisma, g.userId, ctx),
    ]);
    const may =
      actor.permissions.includes(GRANT_KEY) ||
      (actor.permissions.includes(TEMP_GRANT_KEY) && g.givenById === actorId);
    if (!may || !(bestLevel(actor.jobRoles) < bestLevel(person.jobRoles)))
      throw new Refused('MAY_NOT_TAKE_BACK', 'You may not take this back');
    if (g.effect === 'ADD') await this.assertNotLastOwner(this.prisma, ctx, g.userId, g.key);
    return this.prisma.$transaction(async (tx) => {
      const n = await tx.personGrant.updateMany({
        where: { id: g.id, status: { in: ['ACTIVE', 'WAITING'] } },
        data: {
          status: 'TAKEN_BACK',
          endedAt: clock.now(),
          endedById: actorId,
          endWhy: why ?? null,
        },
      });
      if (n.count !== 1) throw new ConflictException('Already ended');
      if (g.approvalId) {
        await tx.approvalRequest.updateMany({
          where: { id: g.approvalId, status: 'PENDING' },
          data: { status: 'CANCELLED', decisionNote: 'Cancelled: the right was taken back' },
        });
      }
      await this.log.write(tx, ctx, {
        what: 'GRANT_TAKEN_BACK',
        actorId,
        forUserId: g.userId,
        before: this.shape(g),
        why,
      });
      return this.shape(await tx.personGrant.findUniqueOrThrow({ where: { id: g.id } }));
    });
  }

  /** RS15: every refused attempt is a line in the log. */
  async refused(ctx: Ctx, actorId: string, userId: string | null, dto: unknown, e: unknown) {
    const body = (e as any)?.getResponse?.() ?? {};
    await this.prisma.$transaction((tx) =>
      this.log.write(tx, ctx, {
        what: 'REFUSED',
        actorId,
        forUserId: userId,
        after: { asked: dto as any, code: body.code ?? null },
        why: body.message ?? String((e as Error)?.message ?? e),
      }),
    );
    if (body.code === 'TO_ONESELF') {
      await this.audit.log({
        actorUserId: actorId,
        action: 'RIGHTS_TO_ONESELF_REFUSED',
        entityType: 'User',
        entityId: actorId,
        metadata: { orgId: ctx.organizationId, branchId: ctx.branchId },
      });
    }
  }

  /** RS27: the last active owner keeps the rights that keep the business run. */
  async assertNotLastOwner(db: Db, ctx: Ctx, userId: string, key?: string) {
    const r = await rightsHere(db, userId, ctx);
    if (!r.jobRoles.includes('OWNER')) return;
    if (key && !KEEPS_IT_RUN.includes(key)) return;
    const owners = await this.activeOwners(db, ctx);
    if (owners.filter((o) => o !== userId).length === 0)
      throw new Refused(
        'LAST_OWNER',
        'The last owner cannot be removed, stopped or stripped (RS27)',
      );
  }

  async activeOwners(db: Db, ctx: Ctx): Promise<string[]> {
    const ms = await (db as Tx).membership.findMany({
      where: { organizationId: ctx.organizationId, status: 'ACTIVE' },
      select: { userId: true, branchId: true },
    });
    const out = new Set<string>();
    for (const m of ms) {
      if (out.has(m.userId)) continue;
      const r = await rightsHere(db, m.userId, {
        organizationId: ctx.organizationId,
        branchId: m.branchId,
      });
      if (r.jobRoles.includes('OWNER')) out.add(m.userId);
    }
    return [...out];
  }
}
