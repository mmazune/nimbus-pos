import { Injectable, OnModuleInit } from '@nestjs/common';
import { JobRole, StaffAlertKind } from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { JobsService } from '../jobs/jobs.service';
import { OutboxService } from '../outbox/outbox.service';
import { refusesAmount } from '../outbox/mail-sender';
import { ALERT_KINDS } from './alert-kinds';
import { FrontlineStaffOnboardingService } from '../hr/frontline-staff-onboarding.service';

const words = (kind: string) => kind.replace(/_/g, ' ').toLowerCase();
/**
 * A figure that differs says which figure and which day, never the amounts (a message never
 * carries money, part 3): "It is about sales.net on 2026-12-26, changed after the day was closed."
 */
const whatAndWhen = (a: { kind: StaffAlertKind; subjectType: string; payload: unknown }) => {
  const p = (a.payload ?? {}) as { measureId?: string; businessDay?: string };
  if (a.kind !== 'MEASURES_DIFFER' || !p.measureId || !p.businessDay) return '';
  const said = `It is about ${p.measureId} on ${p.businessDay}${a.subjectType === 'MeasureLate' ? ', changed after the day was closed' : ''}. `;
  return refusesAmount(said) ? '' : said;
};

/**
 * T17 part 2 and 3: the clock's job `alerts.climb` (every minute, every venue).
 *  - Climbs: every open staff alert past its wait is marked climbed, and every approval request
 *    past its wait too (before T17 they climbed only when somebody opened the list).
 *  - Mails: an alert whose kind asks for mail (ALERT_KINDS[k].mail) is mailed to the people of
 *    that step who have a mailbox: when raised to its first audience, when climbed to the ones
 *    it climbs to. One message per alert, step and person: the outbox key; a second beat finds
 *    the first. The text names the kind and the section; no amount, no guest's name.
 */
@Injectable()
export class AlertMailService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
    private readonly outbox: OutboxService,
  ) {}

  onModuleInit() {
    this.jobs.register('alerts.climb', async (c) =>
      this.climbAndMail(c.now, c.run.scopeId === '*' ? (c.run.branchId ?? null) : c.run.branchId),
    );
  }

  async climbAndMail(now: Date, branchId: string | null = null) {
    const climbed = await this.prisma.$queryRaw<{ id: string }[]>`
      UPDATE staff_alerts SET climbed_at = ${now}
       WHERE state = 'OPEN' AND climbed_at IS NULL AND climbs_at <= ${now}
         AND (${branchId}::text IS NULL OR branch_id = ${branchId})
      RETURNING id`;
    const requests = await this.prisma.$queryRaw<{ id: string; branch_id: string }[]>`
      UPDATE approval_requests SET climbed_at = ${now}
       WHERE status = 'PENDING' AND climbed_at IS NULL AND climbs_at <= ${now}
         AND (${branchId}::text IS NULL OR branch_id = ${branchId})
      RETURNING id, branch_id`;
    for (const r of requests)
      await this.prisma.auditLog.create({
        data: {
          action: 'APPROVAL_CLIMBED',
          entityType: 'ApprovalRequest',
          entityId: r.id,
          branchId: r.branch_id,
          metadata: {
            branchId: r.branch_id,
            climbedAt: now.toISOString(),
            to: 'MANAGER',
            by: 'alerts.climb',
          },
        },
      });

    const raisedKinds = (Object.keys(ALERT_KINDS) as StaffAlertKind[]).filter(
      (k) => ALERT_KINDS[k].mail === 'raised',
    );
    const climbKinds = (Object.keys(ALERT_KINDS) as StaffAlertKind[]).filter(
      (k) => ALERT_KINDS[k].mail === 'climbed',
    );
    const since = new Date(now.getTime() - 24 * 3600_000);
    const toMail = await this.prisma.staffAlert.findMany({
      where: {
        state: 'OPEN',
        ...(branchId ? { branchId } : {}),
        OR: [
          { kind: { in: raisedKinds }, raisedAt: { gte: since } },
          { kind: { in: climbKinds }, climbedAt: { not: null, gte: since } },
        ],
      },
      take: 500,
    });
    let mails = 0;
    for (const a of toMail) {
      const row = ALERT_KINDS[a.kind];
      const step = row.mail === 'raised' ? 'raised' : 'climbed';
      const roles = step === 'raised' ? row.firstTold : row.climbsTo;
      for (const p of await this.peopleOf(a.orgId, a.branchId, roles)) {
        const m = await this.outbox.write(this.prisma, {
          orgId: a.orgId,
          branchId: a.branchId,
          channel: 'EMAIL',
          kind: 'ALERT',
          to: p.email,
          subject: `Nimbus: ${words(a.kind)}`,
          body:
            `An alert waits for you in Nimbus (${row.section}): ${words(a.kind)}. ` +
            whatAndWhen(a) +
            (step === 'climbed' ? 'Nobody answered it in time, so it came to you. ' : '') +
            'Open Nimbus to see it.',
          key: `alert:${a.id}:${step}:${p.id}`,
          source: { type: 'StaffAlert', id: a.id },
        });
        if (m.createdAt.getTime() >= now.getTime() - 60_000) mails++;
      }
    }
    return {
      climbed: climbed.length,
      requestsClimbed: requests.length,
      alertsMailed: toMail.length,
      mails,
    };
  }

  /** The people of these job roles in this branch who have a mailbox. */
  private async peopleOf(orgId: string, branchId: string, roles: JobRole[]) {
    if (!roles.length) return [];
    const urs = await this.prisma.userRole.findMany({
      where: {
        role: { jobRole: { in: roles } },
        AND: [{ OR: [{ orgId: null }, { orgId }] }, { OR: [{ branchId: null }, { branchId }] }],
        user: { isActive: true, memberships: { some: { branchId, status: 'ACTIVE' } } },
      },
      select: { user: { select: { id: true, email: true } } },
    });
    const seen = new Map<string, { id: string; email: string }>();
    for (const u of urs)
      if (u.user.email && !FrontlineStaffOnboardingService.isSyntheticEmail(u.user.email))
        seen.set(u.user.id, u.user);
    return [...seen.values()];
  }
}
