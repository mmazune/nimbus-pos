import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../common/prisma';
import { businessDayOf } from '../modules/approval-requests/business-day';
import { dayAdd } from './filters';
import { dayStart } from './sources';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export interface RegisterLine {
  day: string;
  at: string | null;
  what: string;
  who: string | null;
  worth: string | null;
  state: string;
  kind: string;
  ref: string;
}

/**
 * T17 part 9: the two registers of 12_REPORTS that today's records can fill (R-7: the manager's
 * day and week reports list what went wrong by themselves; she may add words, not leave a line out).
 *
 *  - What went wrong: a till over or short, a void after the bill was printed, a bill let go without
 *    full payment, mobile money not confirmed after 10 minutes, a job of the venue that gave up.
 *  - What is broken: a device not seen for 15 minutes, a print that failed, a message that never
 *    arrived, a job that gave up.
 * "Handed in" (the staff's own forms: incidents, faults) comes with T21; until then a fault a person
 * saw is not in "broken" and the answer says so.
 */
@Injectable()
export class RegistersService {
  constructor(private readonly prisma: PrismaService) {}

  private async window(orgId: string, from?: string, to?: string, now = new Date()) {
    const s = await this.prisma.orgSettings.findUnique({
      where: { orgId },
      select: { businessDayEndsHour: true },
    });
    const E = s?.businessDayEndsHour ?? 5;
    const today = businessDayOf(now, E);
    const a = from ?? today;
    const b = to ?? a;
    if (!DAY.test(a) || !DAY.test(b) || b < a)
      throw new BadRequestException('Days are written YYYY-MM-DD, the first first');
    return { E, a, b, start: dayStart(a, E), end: dayStart(dayAdd(b, 1), E) };
  }

  async wentWrong(
    ctx: { organizationId: string; branchId: string },
    from?: string,
    to?: string,
    now = new Date(),
  ) {
    const { E, a, b, start, end } = await this.window(ctx.organizationId, from, to, now);
    const day = Prisma.raw(`to_char(x.at + make_interval(hours => ${3 - E}), 'YYYY-MM-DD')`);
    // T21A part 2: a till and a paper stand on the day they belong to (the night runs past the
    // hour until the last drawer is counted), not on the clock's; older rows, by the clock.
    const rows = await this.prisma.$queryRaw<Record<string, any>[]>`
      SELECT COALESCE(x.bday, ${day}) AS day, x.* FROM (
        SELECT 'TILL' AS kind, t.id AS ref, COALESCE(t.closed_at, t.reconciled_at) AS at,
               t.till_code || CASE WHEN COALESCE(t.variance, 0) < 0 THEN ' short' ELSE ' over' END AS what,
               t.operator_user_id AS who_id, abs(t.variance)::text AS worth,
               CASE WHEN t.variance_signed_off_at IS NOT NULL THEN 'Settled' ELSE 'Not decided yet' END AS state,
               t.business_day AS bday
          FROM till_sessions t
         WHERE t.branch_id = ${ctx.branchId} AND COALESCE(t.variance, 0) <> 0
           AND ((t.business_day >= ${a} AND t.business_day <= ${b})
             OR (t.business_day IS NULL AND COALESCE(t.closed_at, t.reconciled_at) >= ${start} AND COALESCE(t.closed_at, t.reconciled_at) < ${end}))
        UNION ALL
        SELECT 'INCIDENT', h.id, h.sent_at, 'An incident: ' || COALESCE(h.answers->>'what', 'reported'), h.by_user_id,
               NULL, CASE h.state WHEN 'SETTLED' THEN 'Settled' WHEN 'ACCEPTED' THEN 'Read, not settled' ELSE 'Not read yet' END,
               h.business_day
          FROM handed_in h
         WHERE h.branch_id = ${ctx.branchId} AND h.form = 'IN' AND h.state <> 'DRAFT'
           AND h.business_day >= ${a} AND h.business_day <= ${b}
           AND NOT EXISTS (SELECT 1 FROM handed_in n WHERE n.previous_id = h.id)
        UNION ALL
        SELECT 'VOID_AFTER_PRINT', i.id, i.voided_at, 'A line taken off after the bill was printed', i.voided_by_id,
               i.subtotal::text, 'To be looked at', NULL::text
          FROM order_items i JOIN orders o ON o.id = i.order_id
         WHERE o.branch_id = ${ctx.branchId} AND i.voided_at >= ${start} AND i.voided_at < ${end}
           AND EXISTS (SELECT 1 FROM bill_prints bp WHERE bp.order_id = o.id AND bp.created_at < i.voided_at)
        UNION ALL
        SELECT 'LET_GO', o.id, o.updated_at, 'A bill let go without full payment', o.agreed_let_go_by_id,
               GREATEST(o.total - COALESCE(o.agreed_spend, 0), 0)::text, COALESCE(o.agreed_let_go_reason, 'No reason written'), NULL::text
          FROM orders o
         WHERE o.branch_id = ${ctx.branchId} AND o.agreed_let_go_by_id IS NOT NULL
           AND o.updated_at >= ${start} AND o.updated_at < ${end}
        UNION ALL
        SELECT 'MOMO_NOT_CONFIRMED', p.id, p.created_at, 'Mobile money not confirmed after 10 minutes', p.entered_by_id,
               p.amount::text, CASE WHEN p.status = 'PENDING' THEN 'Still waiting' ELSE 'Taken, not seen' END, NULL::text
          FROM payments p
         WHERE p.branch_id = ${ctx.branchId} AND p.method = 'MOMO'
           AND (p.status = 'PENDING' OR p.verification_status = 'UNVERIFIED')
           AND p.created_at >= ${start} AND p.created_at < ${end} AND p.created_at < ${new Date(now.getTime() - 10 * 60_000)}
        UNION ALL
        SELECT 'JOB_GAVE_UP', r.id, r.finished_at, 'A job gave up: ' || j.name, NULL, NULL, 'Told the manager', NULL::text
          FROM job_runs r JOIN jobs j ON j.code = r.job_code
         WHERE r.state = 'GAVE_UP' AND (r.branch_id = ${ctx.branchId} OR (r.branch_id IS NULL AND r.org_id = ${ctx.organizationId}))
           AND r.finished_at >= ${start} AND r.finished_at < ${end}
      ) x ORDER BY x.at`;
    return { from: a, to: b, lines: await this.named(rows) };
  }

  async broken(ctx: { organizationId: string; branchId: string }, now = new Date()) {
    const seen = new Date(now.getTime() - 15 * 60_000);
    const since = new Date(now.getTime() - 7 * 86_400_000);
    const rows = await this.prisma.$queryRaw<Record<string, any>[]>`
      SELECT * FROM (
        SELECT 'DEVICE' AS kind, d.id AS ref, d.last_seen_at AS at, d.name || ' not seen for 15 minutes' AS what,
               NULL AS who_id, NULL AS worth, 'Not seen since ' || to_char(d.last_seen_at + interval '3 hours', 'Dy HH24:MI') AS state
          FROM devices d WHERE d.branch_id = ${ctx.branchId} AND d.status = 'ACTIVE' AND d.last_seen_at < ${seen}
        UNION ALL
        SELECT 'PRINT', p.id, p.updated_at, 'A print failed at ' || COALESCE(p.station::text, 'a printer'), p.requested_by_id,
               NULL, COALESCE(left(p.last_error, 120), 'Failed')
          FROM print_jobs p WHERE p.branch_id = ${ctx.branchId} AND p.status = 'FAILED' AND p.updated_at >= ${since}
        UNION ALL
        SELECT 'MESSAGE', m.id, m.created_at, 'A message that never arrived (' || lower(m.kind::text) || ')', m.created_by_id,
               NULL, COALESCE(left(m.last_error, 120), 'Failed')
          FROM outbox_messages m WHERE m.org_id = ${ctx.organizationId} AND (m.branch_id IS NULL OR m.branch_id = ${ctx.branchId})
           AND m.state = 'FAILED' AND m.created_at >= ${since}
        UNION ALL
        SELECT 'JOB', r.id, r.finished_at, 'A job gave up: ' || j.name, NULL, NULL, COALESCE(left(r.error, 120), 'Gave up')
          FROM job_runs r JOIN jobs j ON j.code = r.job_code
         WHERE r.state = 'GAVE_UP' AND (r.branch_id = ${ctx.branchId} OR (r.branch_id IS NULL AND r.org_id = ${ctx.organizationId}))
           AND r.finished_at >= ${since}
      ) x ORDER BY x.at DESC NULLS LAST`;
    return {
      lines: await this.named(rows),
      notYet: 'A fault a person saw (a fridge, a printer) is handed in with T21',
    };
  }

  private async named(rows: Record<string, any>[]): Promise<RegisterLine[]> {
    const ids = [...new Set(rows.map((r) => r.who_id).filter(Boolean))] as string[];
    const users = ids.length
      ? await this.prisma.user.findMany({
          where: { id: { in: ids } },
          select: { id: true, firstName: true, lastName: true },
        })
      : [];
    const name = new Map(
      users.map((u) => [u.id, `${u.firstName ?? ''} ${(u.lastName ?? '').slice(0, 1)}.`.trim()]),
    );
    return rows.map((r) => ({
      day: r.day ?? (r.at ? new Date(r.at).toISOString().slice(0, 10) : ''),
      at: r.at ? new Date(r.at).toISOString() : null,
      what: r.what,
      who: r.who_id ? (name.get(r.who_id) ?? null) : null,
      worth: r.worth == null ? null : new Decimal(String(r.worth)).toFixed(2),
      state: r.state,
      kind: r.kind,
      ref: r.ref,
    }));
  }
}
