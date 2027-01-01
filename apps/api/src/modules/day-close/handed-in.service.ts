import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { JobRole, Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { clock } from '../../common/clock';
import { rightsHere } from '../../common/auth/rights-here';
import { bestLevel } from '../../common/auth/levels';
import { personFromPin } from '../../common/money/digits';
import { IS_CLOSED, dayHere } from '../../common/day/day-here';
import { TillCounted } from '../../common/day/day-events';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { RegistersService } from '../../measures/registers.service';
import { QuickPinService } from '../auth/quick-pin.service';

type Ctx = { organizationId: string; branchId: string };
type Me = { id: string };
type Tx = Prisma.TransactionClient;
export type Form = 'DC' | 'SR' | 'DR' | 'IN';
export type PaperState = 'DRAFT' | 'SENT' | 'BACK' | 'ACCEPTED' | 'SETTLED';
export type Level = 'SUPERVISOR' | 'MANAGER' | 'OWNER';

/** R-1: a drawer more than this far off goes to the manager (the venue's setting, 5,000 to start). */
export const R1_OFF = new Decimal(5000);
/** V3-55, R-8: money and safety climb after 1 hour; the rest after 12 (or the next opening). */
export const URGENT_MS = 3600_000;
export const PLAIN_MS = 12 * 3600_000;
/** Incidents that are safety (V3-55). */
export const SAFETY = ['HURT', 'FIGHT', 'THEFT', 'FIRE', 'POLICE', 'FOOD'];
const LV: Record<Level, number> = { SUPERVISOR: 3, MANAGER: 1, OWNER: 0 };
const UP: Record<Level, Level | null> = { SUPERVISOR: 'MANAGER', MANAGER: 'OWNER', OWNER: null };
const FORMS: Form[] = ['DC', 'SR', 'DR', 'IN'];

export interface Sight {
  /** It may be read at all. */
  see: boolean;
  /** A count's difference and what should have been there (R-2). */
  difference: boolean;
  /** The private box: a guest's name and phone, a note about staff (R-9). */
  private: boolean;
}

/**
 * T21A part 5: what a person may read of a paper, by their best level here, whether they wrote it,
 * its form and its state. The one rule the routes and the role table (Done-when 8) both read.
 *
 *  - A draft: its writer only.
 *  - The writer reads their own paper; a count's difference only once it is accepted (R-2).
 *  - Owner and manager read every paper sent, with its difference and its private box (R-9).
 *  - The supervisor reads the drawer counts (blind until accepted, R-2), the incidents (without
 *    the private box) and her own shift report; never a day report.
 *  - The accountant reads the money papers (drawer counts, day reports) once accepted.
 *  - The auditor reads what is settled or accepted, without the private box.
 *  - Everybody else: their own papers only.
 */
export function sightOf(
  form: Form,
  state: PaperState,
  viewer: { level: number; roles: JobRole[] },
  writer: boolean,
): Sight {
  const accepted = state === 'ACCEPTED' || state === 'SETTLED';
  const none: Sight = { see: false, difference: false, private: false };
  if (state === 'DRAFT') return writer ? { see: true, difference: false, private: true } : none;
  if (viewer.level <= 1) return { see: true, difference: true, private: true };
  if (writer) return { see: true, difference: accepted, private: true };
  const roles = new Set(viewer.roles);
  if (roles.has('ACCOUNTANT')) {
    return form === 'DC' || form === 'DR'
      ? { see: accepted, difference: accepted, private: false }
      : none;
  }
  if (roles.has('AUDITOR')) return { see: accepted, difference: accepted, private: false };
  if (roles.has('SUPERVISOR')) {
    if (form === 'DC') return { see: true, difference: accepted, private: false };
    if (form === 'IN') return { see: true, difference: false, private: false };
    return none;
  }
  return none;
}

/**
 * T21A part 5: the papers that are handed in (12_REPORTS), under the four laws: nobody checks
 * their own; what was sent never changes (a trigger); a count is never replaced (a recount is a
 * new paper that points back); accepted is not settled (settling is its own act, with words).
 */
@Injectable()
export class HandedInService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly alerts: StaffAlertsService,
    private readonly registers: RegistersService,
    private readonly quickPin: QuickPinService,
  ) {}

  private async viewer(ctx: Ctx, id: string) {
    const r = await rightsHere(this.prisma, id, ctx);
    return { level: bestLevel(r.jobRoles), roles: r.jobRoles, perms: r.permissions };
  }

  private async event(
    db: Tx | PrismaService,
    paperId: string,
    what: string,
    byId: string | null,
    words?: string | null,
    toLevel?: string | null,
  ) {
    await db.handedInEvent.create({
      data: {
        handedInId: paperId,
        what,
        byUserId: byId,
        words: words ?? null,
        toLevel: toLevel ?? null,
        at: clock.now(),
      },
    });
  }

  private async toCheck(
    db: Tx | PrismaService,
    ctx: Ctx,
    p: { id: string; form: string; toLevel: string; businessDay: string },
  ) {
    await this.alerts.raise(db as Tx, ctx, {
      kind: 'PAPER_TO_CHECK',
      subjectType: 'HandedIn',
      subjectId: p.id,
      summary: `A ${p.form} paper of ${p.businessDay} waits for the ${p.toLevel.toLowerCase()}`,
      payload: { toLevel: p.toLevel, form: p.form },
    });
  }

  private climbsAt(urgent: boolean, from: Date) {
    return new Date(from.getTime() + (urgent ? URGENT_MS : PLAIN_MS));
  }

  // ── writing ───────────────────────────────────────────────────────────────────────────────

  /**
   * After a drawer is counted: its drawer count is handed in by the house, for the till's own
   * cashier, with the figures from the register. Within R-1 it is accepted by the system and
   * says so; further off it goes to the manager, as money, in 1 hour.
   */
  async drawerCountIn(e: TillCounted) {
    const t = await this.prisma.tillSession.findUnique({ where: { id: e.tillId } });
    if (!t || t.countedCash === null || t.expectedCash === null) return null;
    const had = await this.prisma.handedIn.findFirst({
      where: { branchId: e.ctx.branchId, form: 'DC', subjectId: t.id },
      select: { id: true },
    });
    if (had) return had; // law 3: a count is never replaced
    const day =
      t.businessDay ??
      (
        await this.prisma.$transaction((tx) =>
          dayHere(tx, e.ctx, { userId: t.operatorUserId, open: false }),
        )
      ).day;
    const diff = new Decimal(t.countedCash).sub(new Decimal(t.expectedCash));
    const near = diff.abs().lte(R1_OFF);
    const now = clock.now();
    const p = await this.prisma.handedIn.create({
      data: {
        orgId: e.ctx.organizationId,
        branchId: e.ctx.branchId,
        businessDay: day,
        form: 'DC',
        byUserId: t.operatorUserId,
        withUserId: e.byUserId !== t.operatorUserId ? e.byUserId : null,
        state: near ? 'ACCEPTED' : 'SENT',
        toLevel: near ? 'SUPERVISOR' : 'MANAGER',
        firstLevel: near ? 'SUPERVISOR' : 'MANAGER',
        urgent: true,
        climbsAt: near ? null : this.climbsAt(true, now),
        subjectType: 'TillSession',
        subjectId: t.id,
        figures: {
          tillCode: t.tillCode,
          counted: new Decimal(t.countedCash).toFixed(2),
          expected: new Decimal(t.expectedCash).toFixed(2),
          openedAt: t.openedAt.toISOString(),
          countedAt: (t.reconciledAt ?? now).toISOString(),
          // T16B parts 0a and 0b: the paper says how much of another day this drawer holds.
          ...(e.otherDays?.fromOtherDays.length
            ? { fromOtherDays: e.otherDays.fromOtherDays }
            : {}),
        },
        answers: { why: e.reason ?? null },
        difference: diff,
        sentAt: now,
        acceptedAt: near ? now : null,
        acceptedHow: near ? 'SYSTEM' : null,
      },
    });
    await this.event(this.prisma, p.id, 'SENT', e.byUserId, null, p.toLevel);
    if (near)
      await this.event(
        this.prisma,
        p.id,
        'ACCEPTED',
        null,
        'Nothing wrong in it: accepted by the house',
        p.toLevel,
      );
    else await this.toCheck(this.prisma, e.ctx, p);
    return p;
  }

  /** At the close: the manager's day report, drafted by the house (figures, what went wrong). */
  async draftDayReport(tx: Tx, ctx: Ctx, day: string, closerId: string | null, figures: unknown) {
    const writer =
      closerId ??
      (
        await tx.membership.findFirst({
          where: { branchId: ctx.branchId, role: { jobRole: 'MANAGER' } },
          orderBy: { createdAt: 'asc' },
          select: { userId: true },
        })
      )?.userId;
    if (!writer) return null;
    const had = await tx.handedIn.findFirst({
      where: { branchId: ctx.branchId, businessDay: day, form: 'DR' },
    });
    if (had) return had;
    // R-7: the day report lists what went wrong by itself, from T17's list, at its drafting.
    const wrong = (await this.registers.wentWrong(ctx, day, day, clock.now())).lines;
    return tx.handedIn.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        businessDay: day,
        form: 'DR',
        byUserId: writer,
        state: 'DRAFT',
        toLevel: 'OWNER',
        firstLevel: 'OWNER',
        urgent: false,
        subjectType: 'BusinessDay',
        subjectId: day,
        figures: figures as Prisma.InputJsonValue,
        wrong: wrong as unknown as Prisma.InputJsonValue,
      },
    });
  }

  /**
   * POST /api/handed-in: a paper handed in (SR, IN; DC only as a recount, DR by sending its draft).
   * The house fills in the figures; the person adds what only a person knows.
   */
  async handIn(
    ctx: Ctx,
    me: Me,
    b: {
      form: Form;
      day?: string;
      answers?: Record<string, unknown>;
      private?: Record<string, unknown>;
      previousId?: string;
      counted?: string;
      secondPin?: string;
    },
  ) {
    if (!FORMS.includes(b.form)) throw new BadRequestException('DC, SR, DR or IN');
    const v = await this.viewer(ctx, me.id);
    if (!v.perms.includes('pos:handin:write'))
      throw new ForbiddenException({
        code: 'MAY_NOT',
        message: 'Handing in papers is not yours here',
      });
    if (b.form === 'DR') {
      throw new BadRequestException({
        code: 'DR_IS_DRAFTED',
        message: 'The day report is drafted by the house at the close: send it',
      });
    }
    if (b.form === 'DC') return this.recount(ctx, me, b);
    const now = clock.now();
    const day =
      b.day ??
      (await this.prisma.$transaction((tx) => dayHere(tx, ctx, { userId: me.id, open: false })))
        .day;
    const answers = (b.answers ?? {}) as Record<string, unknown>;
    let wrong: unknown[] = [];
    let figures: Record<string, unknown> = {};
    let toLevel: Level;
    let urgent = false;
    let systemOk = false;
    if (b.form === 'SR') {
      const w = await this.registers.wentWrong(ctx, day, day, now);
      wrong = w.lines;
      figures = { day, wentWrong: w.lines.length };
      const lines = Array.isArray(answers.lines)
        ? (answers.lines as { ok?: boolean; words?: string }[])
        : [];
      // R-4: a check is yes or no; a no has a reason in words.
      for (const l of lines) {
        if (l.ok === false && (!l.words || l.words.trim().length < 2)) {
          throw new BadRequestException({ code: 'R4', message: 'A "no" has a reason in words' });
        }
      }
      systemOk = lines.every((l) => l.ok !== false) && wrong.length === 0;
      toLevel = 'MANAGER';
    } else {
      const kind = String(answers.kind ?? '').toUpperCase();
      if (!answers.what || String(answers.what).trim().length < 3) {
        throw new BadRequestException({ code: 'WHAT', message: 'An incident says what happened' });
      }
      urgent = SAFETY.includes(kind);
      toLevel = 'MANAGER';
      figures = { day, kind };
    }
    const p = await this.prisma.$transaction(async (tx) => {
      const d = await tx.businessDay.findUnique({
        where: { branchId_day: { branchId: ctx.branchId, day } },
      });
      if (d && (IS_CLOSED as string[]).includes(d.status) && b.form === 'SR') {
        // A paper for a closed day still goes in (it was the night's): it lands as it is.
      }
      const row = await tx.handedIn.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          businessDay: day,
          form: b.form,
          byUserId: me.id,
          state: systemOk ? 'ACCEPTED' : 'SENT',
          toLevel,
          firstLevel: toLevel,
          urgent,
          climbsAt: systemOk ? null : this.climbsAt(urgent, now),
          subjectType: b.form === 'SR' ? 'User' : 'Incident',
          subjectId: me.id,
          figures: figures as Prisma.InputJsonValue,
          answers: answers as Prisma.InputJsonValue,
          private: (b.private ?? null) as Prisma.InputJsonValue,
          wrong: wrong as Prisma.InputJsonValue,
          sentAt: now,
          acceptedAt: systemOk ? now : null,
          acceptedHow: systemOk ? 'SYSTEM' : null,
        },
      });
      await this.event(tx, row.id, 'SENT', me.id, null, toLevel);
      if (systemOk)
        await this.event(
          tx,
          row.id,
          'ACCEPTED',
          null,
          'Nothing wrong in it: accepted by the house',
          toLevel,
        );
      else await this.toCheck(tx, ctx, row);
      if (b.form === 'IN') {
        // The owner and the supervisor are told of an incident as it is handed in.
        await this.alerts.raise(tx, ctx, {
          kind: 'PAPER_CLIMBED',
          subjectType: 'HandedInTold',
          subjectId: row.id,
          summary: `An incident${urgent ? ' (safety)' : ''} was handed in`,
          payload: { told: ['OWNER', 'SUPERVISOR'], form: 'IN' },
        });
      }
      return row;
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'PAPER_HANDED_IN',
      entityType: 'HandedIn',
      entityId: p.id,
      metadata: { branchId: ctx.branchId, form: b.form, day, state: p.state },
    });
    return this.shape(p, await this.sight(ctx, me, p));
  }

  /** Law 3: a second count is a new paper pointing at the first, with a second person (R-3). */
  private async recount(
    ctx: Ctx,
    me: Me,
    b: {
      previousId?: string;
      counted?: string;
      secondPin?: string;
      answers?: Record<string, unknown>;
    },
  ) {
    if (!b.previousId) {
      throw new ConflictException({
        code: 'COUNT_NEVER_REPLACED',
        message:
          'A drawer count is handed in by the count itself; a second count points at the first',
      });
    }
    const prev = await this.prisma.handedIn.findFirst({
      where: { id: b.previousId, branchId: ctx.branchId, form: 'DC' },
    });
    if (!prev) throw new NotFoundException('No such count here');
    if (prev.state !== 'BACK')
      throw new ConflictException({
        code: 'NOT_SENT_BACK',
        message: 'A second count comes only after a send-back',
      });
    return this.answer(ctx, me, prev.id, {
      answers: b.answers ?? {},
      counted: b.counted,
      secondPin: b.secondPin,
    });
  }

  // ── checking ──────────────────────────────────────────────────────────────────────────────

  private async checkable(ctx: Ctx, me: Me, id: string) {
    const p = await this.prisma.handedIn.findFirst({ where: { id, branchId: ctx.branchId } });
    if (!p) throw new NotFoundException('No such paper here');
    // Law 1: nobody checks their own.
    if (p.byUserId === me.id)
      throw new ForbiddenException({ code: 'OWN_PAPER', message: 'Nobody checks their own paper' });
    // T16B part 0e (V3-111): whoever stood beside it (counted the drawer with its cashier) does
    // not accept it either.
    if (p.withUserId && p.withUserId === me.id)
      throw new ForbiddenException({
        code: 'STOOD_BESIDE',
        message: 'You counted this with them: somebody else checks it',
      });
    const v = await this.viewer(ctx, me.id);
    if (!v.perms.includes('pos:handin:check'))
      throw new ForbiddenException({
        code: 'MAY_NOT',
        message: 'Checking papers is not yours here',
      });
    if (v.level > LV[p.toLevel as Level]) {
      throw new ForbiddenException({
        code: 'NOT_YOURS_TO_CHECK',
        message: `This one is for the ${p.toLevel.toLowerCase()}`,
        toLevel: p.toLevel,
      });
    }
    return { p, v };
  }

  /** POST /api/handed-in/:id/accept: yes (R-4); accepted is not settled (law 4). */
  async accept(ctx: Ctx, me: Me, id: string, words?: string) {
    const { p } = await this.checkable(ctx, me, id);
    if (p.state !== 'SENT')
      throw new ConflictException({
        code: 'NOT_WAITING',
        message: `It is ${p.state.toLowerCase()}`,
      });
    const now = clock.now();
    const needsSettling =
      (p.form === 'DC' && p.difference && !new Decimal(p.difference).isZero()) || p.form === 'IN';
    const r = await this.prisma.$transaction(async (tx) => {
      const n = await tx.handedIn.updateMany({
        where: { id: p.id, state: 'SENT' },
        data: {
          state: 'ACCEPTED',
          acceptedAt: now,
          acceptedById: me.id,
          acceptedHow: 'PERSON',
          climbsAt: null,
        },
      });
      if (n.count !== 1)
        throw new ConflictException({ code: 'NOT_WAITING', message: 'Somebody answered it first' });
      await this.event(tx, p.id, 'ACCEPTED', me.id, words ?? null, p.toLevel);
      if (needsSettling) {
        await tx.followUp.create({
          data: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            businessDay: p.businessDay,
            fromType: 'HandedIn',
            fromId: p.id,
            whoId: me.id,
            what: p.form === 'DC' ? "Settle the drawer's difference" : 'Settle the incident',
            byWhen: new Date(now.getTime() + 7 * 86_400_000),
            createdById: me.id,
          },
        });
      }
      await this.alerts.clear(tx, ctx, 'PAPER_TO_CHECK', 'HandedIn', p.id, 'accepted');
      await this.alerts.clear(tx, ctx, 'PAPER_CLIMBED', 'HandedIn', p.id, 'accepted');
      return tx.handedIn.findUniqueOrThrow({ where: { id: p.id } });
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'PAPER_ACCEPTED',
      entityType: 'HandedIn',
      entityId: p.id,
      metadata: { branchId: ctx.branchId, form: p.form },
    });
    return this.shape(r, await this.sight(ctx, me, r));
  }

  /** POST /api/handed-in/:id/send-back: a question, once; a count needs a second person (R-3). */
  async sendBack(ctx: Ctx, me: Me, id: string, question: string, secondPin?: string) {
    if (!question || question.trim().length < 2)
      throw new BadRequestException({
        code: 'R4',
        message: 'A send-back asks a question in words',
      });
    const { p } = await this.checkable(ctx, me, id);
    if (p.state !== 'SENT')
      throw new ConflictException({
        code: 'NOT_WAITING',
        message: `It is ${p.state.toLowerCase()}`,
      });
    // Sent back once: the answer to a send-back is the last word before yes or no.
    const chain = await this.chainOf(p.id);
    if (chain.some((c) => c.backCount > 0) || p.backCount > 0) {
      throw new ConflictException({
        code: 'BACK_ONCE',
        message: 'A paper is sent back once; now it is yes or no',
      });
    }
    let secondId: string | null = null;
    if (p.form === 'DC') {
      if (!secondPin)
        throw new BadRequestException({
          code: 'SECOND',
          message: 'A second count needs a second person',
        });
      secondId = await personFromPin(
        this.prisma,
        (b, x) => this.quickPin.derivePinLookupHash(b, x),
        ctx,
        secondPin,
        me.id,
        'handin.recount',
        null,
      );
      if (secondId === me.id || secondId === p.byUserId)
        throw new BadRequestException({
          code: 'SECOND',
          message: 'The second person is somebody else',
        });
    }
    const now = clock.now();
    const r = await this.prisma.$transaction(async (tx) => {
      const n = await tx.handedIn.updateMany({
        where: { id: p.id, state: 'SENT' },
        data: { state: 'BACK', backCount: 1, climbsAt: null },
      });
      if (n.count !== 1)
        throw new ConflictException({ code: 'NOT_WAITING', message: 'Somebody answered it first' });
      await this.event(tx, p.id, 'BACK', me.id, question.trim(), p.toLevel);
      if (secondId) {
        const t = p.subjectId
          ? await tx.tillSession.findUnique({
              where: { id: p.subjectId },
              select: { tillCode: true },
            })
          : null;
        await tx.confirmation.create({
          data: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            handedInId: p.id,
            personId: secondId,
            sentence: `Will you count till ${t?.tillCode ?? ''} again with its cashier?`.replace(
              '  ',
              ' ',
            ),
            answer: 'YES',
            answeredAt: now,
          },
        });
      }
      await this.alerts.clear(tx, ctx, 'PAPER_TO_CHECK', 'HandedIn', p.id, 'sent back');
      await this.alerts.raise(tx, ctx, {
        kind: 'PAPER_BACK',
        subjectType: 'HandedIn',
        subjectId: p.id,
        summary: 'A paper came back with a question',
        payload: { personId: p.byUserId, question: question.trim() },
      });
      return tx.handedIn.findUniqueOrThrow({ where: { id: p.id } });
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'PAPER_SENT_BACK',
      entityType: 'HandedIn',
      entityId: p.id,
      metadata: { branchId: ctx.branchId, form: p.form, secondId },
    });
    return this.shape(r, await this.sight(ctx, me, r));
  }

  /**
   * POST /api/handed-in/:id/answer: the writer answers a send-back. What was sent never changes
   * (law 2): the answer is a new paper pointing at the old one, sent again to the same level.
   */
  async answer(
    ctx: Ctx,
    me: Me,
    id: string,
    b: { answers?: Record<string, unknown>; counted?: string; secondPin?: string },
  ) {
    const p = await this.prisma.handedIn.findFirst({ where: { id, branchId: ctx.branchId } });
    if (!p) throw new NotFoundException('No such paper here');
    if (p.byUserId !== me.id)
      throw new ForbiddenException({ code: 'NOT_YOURS', message: 'Only its writer answers it' });
    if (p.state !== 'BACK')
      throw new ConflictException({ code: 'NOT_BACK', message: 'It was not sent back' });
    const now = clock.now();
    let figures = p.figures as Record<string, unknown> | null;
    let difference = p.difference;
    if (p.form === 'DC') {
      // A second count (R-3): the house's figure stays, the new count is the person's.
      if (!b.counted)
        throw new BadRequestException({
          code: 'COUNTED',
          message: 'A second count says what was counted',
        });
      const counted = new Decimal(b.counted);
      figures = { ...(figures ?? {}), counted: counted.toFixed(2), recount: true };
      difference = counted.sub(
        new Decimal(String((p.figures as Record<string, unknown>)?.expected ?? '0')),
      );
    }
    // The old paper stays as it was sent back; the unique `previous_id` lets one answer through.
    const r = await this.prisma
      .$transaction(async (tx) => {
        const row = await tx.handedIn.create({
          data: {
            orgId: p.orgId,
            branchId: p.branchId,
            businessDay: p.businessDay,
            form: p.form,
            byUserId: p.byUserId,
            withUserId: p.withUserId,
            state: 'SENT',
            toLevel: p.toLevel,
            firstLevel: p.firstLevel,
            urgent: p.urgent,
            climbsAt: this.climbsAt(p.urgent, now),
            subjectType: p.subjectType,
            subjectId: p.subjectId,
            previousId: p.id,
            figures: (figures ?? Prisma.JsonNull) as Prisma.InputJsonValue,
            answers: {
              ...((p.answers as Record<string, unknown>) ?? {}),
              ...(b.answers ?? {}),
            } as Prisma.InputJsonValue,
            private: (p.private ?? Prisma.JsonNull) as Prisma.InputJsonValue,
            wrong: (p.wrong ?? Prisma.JsonNull) as Prisma.InputJsonValue,
            difference,
            sentAt: now,
            backCount: 1,
          },
        });
        await this.event(tx, p.id, 'ANSWERED', me.id, null, p.toLevel);
        await this.event(
          tx,
          row.id,
          p.form === 'DC' ? 'RECOUNTED' : 'SENT',
          me.id,
          null,
          p.toLevel,
        );
        await this.alerts.clear(tx, ctx, 'PAPER_BACK', 'HandedIn', p.id, 'answered');
        await this.toCheck(tx, ctx, row);
        return row;
      })
      .catch((e) => {
        if ((e as { code?: string })?.code === 'P2002') {
          throw new ConflictException({ code: 'NOT_BACK', message: 'Answered already' });
        }
        throw e;
      });
    return this.shape(r, await this.sight(ctx, me, r));
  }

  /** POST /api/handed-in/:id/send: the writer sends a draft (the day report), with words. */
  async send(ctx: Ctx, me: Me, id: string, answers: Record<string, unknown>) {
    const p = await this.prisma.handedIn.findFirst({ where: { id, branchId: ctx.branchId } });
    if (!p) throw new NotFoundException('No such paper here');
    if (p.byUserId !== me.id)
      throw new ForbiddenException({ code: 'NOT_YOURS', message: 'Only its writer sends it' });
    if (p.state !== 'DRAFT')
      throw new ConflictException({ code: 'SENT_ALREADY', message: 'It was sent' });
    const now = clock.now();
    // R-7: what went wrong is listed by the house; she adds words, never leaves a line out.
    const w = await this.registers.wentWrong(ctx, p.businessDay, p.businessDay, now);
    const { wrong: _ignored, ...words } = (answers ?? {}) as Record<string, unknown>;
    const r = await this.prisma.$transaction(async (tx) => {
      const n = await tx.handedIn.updateMany({
        where: { id: p.id, state: 'DRAFT' },
        data: {
          state: 'SENT',
          sentAt: now,
          answers: words as Prisma.InputJsonValue,
          wrong: w.lines as unknown as Prisma.InputJsonValue,
          climbsAt: this.climbsAt(false, now),
        },
      });
      if (n.count !== 1)
        throw new ConflictException({ code: 'SENT_ALREADY', message: 'It was sent' });
      await this.event(tx, p.id, 'SENT', me.id, null, p.toLevel);
      const row = await tx.handedIn.findUniqueOrThrow({ where: { id: p.id } });
      await this.toCheck(tx, ctx, row);
      return row;
    });
    return this.shape(r, await this.sight(ctx, me, r));
  }

  /** POST /api/handed-in/:id/settle: law 4, accepted is not settled; settling takes words. */
  async settle(ctx: Ctx, me: Me, id: string, words: string) {
    if (!words || words.trim().length < 2)
      throw new BadRequestException({ code: 'R4', message: 'Settling says how, in words' });
    const p = await this.prisma.handedIn.findFirst({ where: { id, branchId: ctx.branchId } });
    if (!p) throw new NotFoundException('No such paper here');
    if (p.byUserId === me.id)
      throw new ForbiddenException({
        code: 'OWN_PAPER',
        message: 'Nobody settles their own paper',
      });
    const v = await this.viewer(ctx, me.id);
    if (v.level > 1)
      throw new ForbiddenException({
        code: 'NEEDS_MANAGER',
        message: 'The manager or the owner settles',
      });
    if (p.state !== 'ACCEPTED')
      throw new ConflictException({
        code: 'NOT_ACCEPTED',
        message: 'Only an accepted paper is settled',
      });
    const now = clock.now();
    await this.prisma.$transaction(async (tx) => {
      await tx.handedIn.update({ where: { id: p.id }, data: { state: 'SETTLED', settledAt: now } });
      await this.event(tx, p.id, 'SETTLED', me.id, words.trim(), p.toLevel);
      await tx.followUp.updateMany({
        where: { fromType: 'HandedIn', fromId: p.id, state: 'OPEN' },
        data: { state: 'DONE', doneAt: now, doneById: me.id, doneWords: words.trim() },
      });
    });
    const r = await this.prisma.handedIn.findUniqueOrThrow({ where: { id: p.id } });
    return this.shape(r, await this.sight(ctx, me, r));
  }

  // ── the climb ─────────────────────────────────────────────────────────────────────────────

  /**
   * R-8, V3-55: a paper nobody at its level read in its hours (1 for money and safety, 12 for the
   * rest), or by the next opening if that is sooner, goes to the next person up; the event stays
   * on it, so both see that it moved.
   */
  async climb(ctx: Ctx, now = clock.now()) {
    const waiting = await this.prisma.handedIn.findMany({
      where: { branchId: ctx.branchId, state: 'SENT', toLevel: { in: ['SUPERVISOR', 'MANAGER'] } },
    });
    let n = 0;
    for (const p of waiting) {
      const due = p.climbsAt && p.climbsAt <= now;
      const opened = !p.urgent
        ? await this.prisma.businessDay.findFirst({
            where: {
              branchId: ctx.branchId,
              day: { gt: p.businessDay },
              openedAt: { lte: now, gte: p.sentAt ?? now },
            },
            select: { id: true },
          })
        : null;
      if (!due && !opened) continue;
      // T16B part 0f (V3-111): "checked", not "read". A paper opened and not answered still
      // climbs after its hours (T21A let an opening alone stop the climb). It waits in SENT until
      // somebody accepts it or sends it back, so only an answer stops it.
      const to = UP[p.toLevel as Level];
      if (!to) continue;
      const moved = await this.prisma.handedIn.updateMany({
        where: { id: p.id, state: 'SENT', toLevel: p.toLevel },
        data: {
          toLevel: to,
          climbedAt: now,
          climbsAt: to === 'OWNER' ? null : this.climbsAt(p.urgent, now),
        },
      });
      if (moved.count !== 1) continue;
      await this.event(
        this.prisma,
        p.id,
        'CLIMBED',
        null,
        `Nobody answered it in ${p.urgent ? '1 hour' : '12 hours'}`,
        to,
      );
      await this.alerts.raise(this.prisma as unknown as Tx, ctx, {
        kind: 'PAPER_CLIMBED',
        subjectType: 'HandedIn',
        subjectId: p.id,
        summary: `A ${p.form} paper went from the ${p.toLevel.toLowerCase()} to the ${to.toLowerCase()}`,
        payload: { from: p.toLevel, to, form: p.form },
      });
      n++;
    }
    return n;
  }

  // ── reading ───────────────────────────────────────────────────────────────────────────────

  private async chainOf(id: string) {
    const out: { id: string; backCount: number }[] = [];
    let cur = await this.prisma.handedIn.findUnique({
      where: { id },
      select: { id: true, previousId: true, backCount: true },
    });
    while (cur?.previousId) {
      cur = await this.prisma.handedIn.findUnique({
        where: { id: cur.previousId },
        select: { id: true, previousId: true, backCount: true },
      });
      if (cur) out.push(cur);
    }
    return out;
  }

  async sight(ctx: Ctx, me: Me, p: { form: string; state: string; byUserId: string }) {
    const v = await this.viewer(ctx, me.id);
    return sightOf(p.form as Form, p.state as PaperState, v, p.byUserId === me.id);
  }

  private shape(p: Record<string, any>, s: Sight, events?: unknown[]) {
    const figures = { ...((p.figures as Record<string, unknown>) ?? {}) };
    if (!s.difference) {
      // R-2: blind until accepted, the till slip too.
      delete figures.expected;
    }
    return {
      id: p.id,
      day: p.businessDay,
      form: p.form,
      state: p.state,
      byUserId: p.byUserId,
      withUserId: p.withUserId,
      toLevel: p.toLevel,
      firstLevel: p.firstLevel,
      urgent: p.urgent,
      climbsAt: p.climbsAt,
      climbedAt: p.climbedAt,
      subjectType: p.subjectType,
      subjectId: p.subjectId,
      previousId: p.previousId,
      figures,
      answers: p.answers,
      wrong: p.wrong,
      difference:
        s.difference && p.difference !== null ? new Decimal(p.difference).toFixed(2) : undefined,
      private: s.private ? p.private : undefined,
      sentAt: p.sentAt,
      backCount: p.backCount,
      acceptedAt: p.acceptedAt,
      acceptedById: p.acceptedById,
      acceptedHow: p.acceptedHow,
      acceptedLine:
        p.acceptedHow === 'SYSTEM' ? 'Nothing wrong in it: accepted by the house' : undefined,
      settledAt: p.settledAt,
      ...(events ? { events } : {}),
    };
  }

  /** GET /api/handed-in/:id: as the reader may see it; a checker's reading is kept (READ). */
  async one(ctx: Ctx, me: Me, id: string) {
    const p = await this.prisma.handedIn.findFirst({ where: { id, branchId: ctx.branchId } });
    if (!p) throw new NotFoundException('No such paper here');
    const v = await this.viewer(ctx, me.id);
    const s = sightOf(p.form as Form, p.state as PaperState, v, p.byUserId === me.id);
    if (!s.see) throw new NotFoundException('No such paper here');
    if (p.state === 'SENT' && p.byUserId !== me.id && v.level <= LV[p.toLevel as Level]) {
      await this.event(this.prisma, p.id, 'READ', me.id, null, p.toLevel);
    }
    const events = await this.prisma.handedInEvent.findMany({
      where: { handedInId: p.id },
      orderBy: { at: 'asc' },
    });
    return this.shape(
      p,
      s,
      events.map((e) => ({
        what: e.what,
        byUserId: e.byUserId,
        words: e.words,
        toLevel: e.toLevel,
        at: e.at,
      })),
    );
  }

  /** GET /api/handed-in?day=&form=&state=: what the reader may see, nothing else. */
  async list(ctx: Ctx, me: Me, q: { day?: string; form?: string; state?: string }) {
    const v = await this.viewer(ctx, me.id);
    const rows = await this.prisma.handedIn.findMany({
      where: {
        branchId: ctx.branchId,
        ...(q.day ? { businessDay: q.day } : {}),
        ...(q.form ? { form: q.form } : {}),
        ...(q.state ? { state: q.state } : {}),
      },
      orderBy: [{ urgent: 'desc' }, { sentAt: 'asc' }],
      take: 500,
    });
    const out = [];
    for (const p of rows) {
      const s = sightOf(p.form as Form, p.state as PaperState, v, p.byUserId === me.id);
      if (s.see) out.push(this.shape(p, s));
    }
    return { count: out.length, items: out };
  }
}
