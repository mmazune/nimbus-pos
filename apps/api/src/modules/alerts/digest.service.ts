import {
    Injectable,
    ForbiddenException,
    NotFoundException,
    ConflictException,
    BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { ChannelDispatcherService } from './channel-dispatcher.service';
import { SourceSignalService } from './source-signal.service';
import { CreateDigestScheduleDto, UpdateDigestScheduleDto } from './dto';
import { JobsService } from '../jobs/jobs.service';

/**
 * Digest Service
 *
 * Manages DigestSchedule CRUD plus a synchronous `runDigest` method that
 * aggregates signals across the configured digestType, formats a single
 * payload, and dispatches it through every configured channel.
 *
 * T17 part 2: the clock's job `digests.due` runs each ACTIVE schedule whose `nextRunAt` has
 * come (`runDue`); POST /api/alerts/digests/:id/run still runs one by hand. Each run's
 * deliveries go to the outbox (T17 part 3).
 */
@Injectable()
export class DigestService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly audit: AuditService,
        private readonly dispatcher: ChannelDispatcherService,
        private readonly signals: SourceSignalService,
        private readonly jobs: JobsService,
    ) { }

    onModuleInit() {
        this.jobs.register('digests.due', async (c) => this.runDue(c.now, c.run.scopeId === '*' ? c.run.orgId : null));
    }

    /**
     * Every ACTIVE schedule due by `now` (of one organisation when asked from a venue). A schedule
     * is taken by moving its `nextRunAt` first (one statement), so two servers never run it twice.
     */
    async runDue(now: Date, orgId: string | null = null) {
        const due = await this.prisma.digestSchedule.findMany({
            where: { status: 'ACTIVE', nextRunAt: { lte: now }, ...(orgId ? { orgId } : {}) },
            select: { id: true, orgId: true, nextRunAt: true },
            take: 200,
        });
        const ran: string[] = [];
        const skipped: { id: string; why: string }[] = [];
        for (const d of due) {
            const took = await this.prisma.digestSchedule.updateMany({
                where: { id: d.id, nextRunAt: d.nextRunAt },
                data: { lastRunAt: now },
            });
            if (took.count !== 1) continue;
            try {
                await this.runDigest(null, d.orgId, d.id);
                ran.push(d.id);
            } catch (e) {
                // One schedule with no channel does not stop the others; it waits for its next time.
                skipped.push({ id: d.id, why: e instanceof Error ? e.message : String(e) });
                const s = await this.prisma.digestSchedule.findUniqueOrThrow({ where: { id: d.id } });
                await this.prisma.digestSchedule.update({
                    where: { id: d.id },
                    data: { nextRunAt: this.computeNextRunAt(s.frequency, s.hourLocal, s.dayOfWeek) },
                });
            }
        }
        return { ran: ran.length, skipped };
    }

    async resolveOrgContext(userId: string): Promise<{ organizationId: string }> {
        const m = await this.prisma.membership.findFirst({
            where: { userId, status: 'ACTIVE' },
        });
        if (!m) throw new ForbiddenException('No active membership found');
        return { organizationId: m.organizationId };
    }

    async list(orgId: string) {
        return this.prisma.digestSchedule.findMany({
            where: { orgId },
            orderBy: { createdAt: 'desc' },
        });
    }

    async create(userId: string, orgId: string, dto: CreateDigestScheduleDto) {
        const existing = await this.prisma.digestSchedule.findUnique({
            where: { orgId_code: { orgId, code: dto.code } },
        });
        if (existing) {
            throw new ConflictException(`Digest schedule "${dto.code}" already exists`);
        }
        if (dto.branchId) {
            const branch = await this.prisma.branch.findFirst({
                where: { id: dto.branchId, organizationId: orgId },
                select: { id: true },
            });
            if (!branch) throw new BadRequestException('branchId not in this organization');
        }
        if (dto.frequency === 'WEEKLY' && (dto.dayOfWeek === undefined || dto.dayOfWeek === null)) {
            throw new BadRequestException('dayOfWeek is required when frequency is WEEKLY');
        }

        const created = await this.prisma.digestSchedule.create({
            data: {
                orgId,
                branchId: dto.branchId ?? null,
                code: dto.code,
                name: dto.name,
                description: dto.description ?? null,
                digestType: dto.digestType,
                frequency: dto.frequency as any,
                hourLocal: dto.hourLocal ?? 7,
                dayOfWeek: dto.dayOfWeek ?? null,
                timezone: dto.timezone ?? 'UTC',
                channelCodes: dto.channelCodes,
                status: (dto.status ?? 'ACTIVE') as any,
                nextRunAt: this.computeNextRunAt(dto.frequency, dto.hourLocal ?? 7, dto.dayOfWeek),
            },
        });

        await this.audit.log({
            actorUserId: userId,
            action: 'DIGEST_SCHEDULE_CREATED',
            entityType: 'DigestSchedule',
            entityId: created.id,
            metadata: {
                code: created.code,
                frequency: created.frequency,
                digestType: created.digestType,
                // This used to omit branchId entirely, making the event structurally
                // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
                // ANDs `metadata.branchId = X-Branch-Id`).
                branchId: created.branchId ?? null,
            },
        });
        return created;
    }

    async update(
        userId: string,
        orgId: string,
        id: string,
        dto: UpdateDigestScheduleDto,
    ) {
        const existing = await this.prisma.digestSchedule.findFirst({
            where: { id, orgId },
        });
        if (!existing) throw new NotFoundException('Digest schedule not found');

        const updated = await this.prisma.digestSchedule.update({
            where: { id },
            data: {
                name: dto.name ?? existing.name,
                description: dto.description ?? existing.description,
                frequency: (dto.frequency ?? existing.frequency) as any,
                hourLocal: dto.hourLocal ?? existing.hourLocal,
                dayOfWeek:
                    dto.dayOfWeek !== undefined ? dto.dayOfWeek : existing.dayOfWeek,
                channelCodes: dto.channelCodes ?? existing.channelCodes,
                status: (dto.status ?? existing.status) as any,
                updatedAt: new Date(),
            },
        });

        await this.audit.log({
            actorUserId: userId,
            action:
                dto.status === 'DISABLED'
                    ? 'DIGEST_SCHEDULE_DISABLED'
                    : 'DIGEST_SCHEDULE_UPDATED',
            entityType: 'DigestSchedule',
            entityId: updated.id,
            metadata: {
                code: updated.code,
                status: updated.status,
                // See DIGEST_SCHEDULE_CREATED above.
                branchId: updated.branchId ?? null,
            },
        });
        return updated;
    }

    async runDigest(userId: string | null, orgId: string, id: string) {
        const schedule = await this.prisma.digestSchedule.findFirst({
            where: { id, orgId },
        });
        if (!schedule) throw new NotFoundException('Digest schedule not found');
        if (schedule.status !== 'ACTIVE') {
            throw new ConflictException('Cannot run a non-ACTIVE digest schedule');
        }
        if (!schedule.channelCodes.length) {
            throw new BadRequestException('Digest schedule has no channels configured');
        }

        const sections = await this.collectSections(orgId, schedule.digestType);
        const summary = formatDigest(schedule.name, sections);

        const channels = await this.prisma.alertChannel.findMany({
            where: { orgId, code: { in: schedule.channelCodes }, status: 'ACTIVE' },
        });

        const deliveries = [];
        for (const channel of channels) {
            const outcome = await this.dispatcher.dispatch(channel, {
                title: `Digest: ${schedule.name}`,
                message: summary,
                severity: 'INFO',
                alertType: `DIGEST:${schedule.digestType}`,
                context: { sections },
            });
            // T17 part 3: the delivery and its outbox message are written together or not at all.
            const delivery = await this.prisma.$transaction(async (tx) => {
              const d = await tx.alertDelivery.create({
                data: {
                    orgId,
                    ruleId: null,
                    channelId: channel.id,
                    alertType: `DIGEST:${schedule.digestType}`,
                    severity: 'INFO' as any,
                    status: outcome.ok
                        ? ('PENDING' as any)
                        : outcome.retryable
                            ? ('RETRY_SCHEDULED' as any)
                            : ('FAILED' as any),
                    attemptCount: 1,
                    maxAttempts: 3,
                    payload: { title: schedule.name, summary, sections } as any,
                    lastError: outcome.ok ? null : outcome.error,
                    failureReason: outcome.ok ? null : outcome.failureReason,
                    sentAt: null, // T17 part 3: set by the outbox when it leaves
                    isTest: false,
                    triggeredById: userId,
                },
              });
              if (outcome.ok)
                await this.dispatcher.hand(
                    tx,
                    d,
                    channel,
                    { title: schedule.name, message: '', severity: 'INFO', alertType: `DIGEST:${schedule.digestType}` },
                    1,
                    schedule.branchId ?? null,
                );
              return d;
            });
            deliveries.push(delivery);
        }

        await this.prisma.digestSchedule.update({
            where: { id: schedule.id },
            data: {
                lastRunAt: new Date(),
                nextRunAt: this.computeNextRunAt(
                    schedule.frequency,
                    schedule.hourLocal,
                    schedule.dayOfWeek,
                ),
            },
        });

        await this.audit.log({
            actorUserId: userId,
            action: 'DIGEST_RUN_TRIGGERED',
            entityType: 'DigestSchedule',
            entityId: schedule.id,
            metadata: {
                code: schedule.code,
                digestType: schedule.digestType,
                deliveries: deliveries.length,
                // See DIGEST_SCHEDULE_CREATED above.
                branchId: schedule.branchId ?? null,
            },
        });

        return { scheduleId: schedule.id, sections, deliveries };
    }

    // ── helpers ──

    private async collectSections(
        orgId: string,
        digestType: string,
    ): Promise<Record<string, unknown[]>> {
        const lower = digestType.toLowerCase();
        const out: Record<string, unknown[]> = {};
        if (lower.includes('owner') || lower.includes('daily')) {
            out.lowStock = await this.signals.evaluateLowStock(orgId);
            out.cashVariance = await this.signals.evaluateCashVariance(orgId);
            out.upcomingReservations = await this.signals.evaluateBookingReminders(
                orgId,
                60 * 24,
            );
            out.billingPaymentFailures =
                await this.signals.evaluateBillingPaymentFailures(orgId);
            out.overdueVendorBills = await this.signals.evaluateOverdueVendorBills(orgId);
        } else if (lower.includes('inventory')) {
            out.lowStock = await this.signals.evaluateLowStock(orgId);
            out.wastageSpikes = await this.signals.evaluateLargeWastageSpike(orgId);
        } else if (lower.includes('finance') || lower.includes('billing')) {
            out.billingPaymentFailures =
                await this.signals.evaluateBillingPaymentFailures(orgId);
            out.overdueVendorBills =
                await this.signals.evaluateOverdueVendorBills(orgId);
            out.cashVariance = await this.signals.evaluateCashVariance(orgId);
        } else {
            out.lowStock = await this.signals.evaluateLowStock(orgId);
            out.cashVariance = await this.signals.evaluateCashVariance(orgId);
        }
        return out;
    }

    private computeNextRunAt(
        frequency: string,
        hourLocal: number,
        dayOfWeek?: number | null,
    ): Date {
        const next = new Date();
        next.setUTCMinutes(0, 0, 0);
        next.setUTCHours(hourLocal);
        if (frequency === 'DAILY') {
            if (next.getTime() <= Date.now()) next.setUTCDate(next.getUTCDate() + 1);
            return next;
        }
        // WEEKLY
        const target = typeof dayOfWeek === 'number' ? dayOfWeek : 1;
        while (next.getUTCDay() !== target || next.getTime() <= Date.now()) {
            next.setUTCDate(next.getUTCDate() + 1);
        }
        return next;
    }
}

function formatDigest(name: string, sections: Record<string, unknown[]>): string {
    const lines = [`Digest "${name}"`, ''];
    for (const [key, rows] of Object.entries(sections)) {
        lines.push(`• ${key}: ${rows.length}`);
    }
    return lines.join('\n');
}
