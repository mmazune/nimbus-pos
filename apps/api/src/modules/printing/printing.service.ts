import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, PrintJob } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { ActorLike, assertWaiterOrderOwnership } from '../../common/auth';
import { allocateNumber } from '../../common/numbering/allocate';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { billFingerprint } from './bill-hash';
import { CHARS_PER_LINE, centre, pdf80mm, row } from './pdf-80mm';

type Ctx = { organizationId: string; branchId: string };
type Tx = Prisma.TransactionClient;
type BillFigures = { billNumber: string; version: number; total: string };

const OPEN = new Set(['NEW', 'SENT', 'IN_KITCHEN', 'READY', 'SERVED']);
const KAMPALA_MS = 3 * 3600_000;

/** UGX 18,500 — whole shillings, grouped (money stays Decimal until it is printed). */
export function ugx(v: Decimal | string | number): string {
  const d = new Decimal(String(v)).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  const neg = d.isNegative();
  const s = d
    .abs()
    .toFixed(0)
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${neg ? '-' : ''}UGX ${s}`;
}
function kampala(d: Date): string {
  const k = new Date(d.getTime() + KAMPALA_MS);
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${k.getUTCDate()} ${months[k.getUTCMonth()]} ${k.getUTCFullYear()} ${String(k.getUTCHours()).padStart(2, '0')}:${String(k.getUTCMinutes()).padStart(2, '0')}`;
}
function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

interface Snapshot {
  orderId: string;
  orderNumber: string;
  table: string | null;
  server: string | null;
  lines: { name: string; quantity: number; unitPrice: string; amount: string }[];
  subtotal: string;
  discount: string;
  serviceCharge: string;
  tax: string;
  total: string;
}

/**
 * T13 phase 4 — printing without a driver (docs/direction/02-life-cycles.md section 3: "Print
 * bill (the bill gets a number) → more ordered after printing? the tile says Bill changed").
 *
 * A bill is printed from an open order: the first print takes a number from the allocator;
 * printing again after lines changed makes the next version under the same number; printing
 * again with nothing changed is "print again" of the same version. A receipt is printed from a
 * paid order. Each print is a job in its station's queue (QUEUED → PRINTING → PRINTED, or
 * FAILED with its error; a failed job is retried, a printed one printed again). The station's own
 * screen or agent takes the next job and prints the 80 mm HTML or PDF this service renders, with
 * the venue's header from settings. No device driver is involved.
 */
@Injectable()
export class PrintingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly alerts: StaffAlertsService,
  ) {}

  private async snapshotOf(
    db: Tx | PrismaService,
    orderId: string,
  ): Promise<{ snap: Snapshot; hash: string }> {
    const o = await db.order.findUniqueOrThrow({
      where: { id: orderId },
      include: {
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            menuItem: { select: { name: true } },
            menuItemServing: { select: { label: true } },
          },
        },
        table: { select: { label: true } },
        user: { select: { firstName: true, lastName: true } },
      },
    });
    const live = o.items.filter((i) => !i.voidedAt);
    const snap: Snapshot = {
      orderId: o.id,
      orderNumber: o.orderNumber,
      table: o.table?.label ?? null,
      server: o.user
        ? `${o.user.firstName} ${o.user.lastName ? `${o.user.lastName[0]}.` : ''}`.trim()
        : null,
      lines: live.map((i) => {
        const open = (i.metadata as { openItem?: { name?: string } } | null)?.openItem?.name;
        const name =
          (open ?? i.menuItem.name) +
          (i.menuItemServing?.label ? ` (${i.menuItemServing.label})` : '');
        return {
          name,
          quantity: i.quantity,
          unitPrice: new Decimal(i.price).toFixed(2),
          amount: new Decimal(i.subtotal).toFixed(2),
        };
      }),
      subtotal: new Decimal(o.subtotal).toFixed(2),
      discount: new Decimal(o.discount).toFixed(2),
      serviceCharge: new Decimal(o.serviceCharge ?? 0).toFixed(2),
      tax: new Decimal(o.tax).toFixed(2),
      total: new Decimal(o.total).toFixed(2),
    };
    return { snap, hash: billFingerprint(o.items, o.total) };
  }

  /** GET /api/pos/orders/:id/bill — the bill's number, version and whether it changed since. */
  async billState(ctx: Ctx, orderId: string) {
    const o = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
      include: { items: { select: { id: true, quantity: true, price: true, voidedAt: true } } },
    });
    if (!o) throw new NotFoundException('Order not found');
    const last = await this.prisma.billPrint.findFirst({
      where: { orderId },
      orderBy: { version: 'desc' },
    });
    if (!last) return { orderId, printed: false, billNumber: null, version: null, changed: false };
    const changed = last.linesHash !== billFingerprint(o.items, o.total);
    return {
      orderId,
      printed: true,
      billPrintId: last.id,
      billNumber: last.billNumber,
      version: last.version,
      printedAt: last.createdAt,
      printedTotal: last.total.toFixed(2),
      currentTotal: new Decimal(o.total).toFixed(2),
      changed,
    };
  }

  /** POST /api/pos/orders/:id/bill/print */
  async printBill(ctx: Ctx, actor: ActorLike, orderId: string, station = 'BILL') {
    const res = await this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
        const o = await tx.order.findFirst({
          where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
        });
        if (!o) throw new NotFoundException('Order not found');
        assertWaiterOrderOwnership(actor as any, o);
        if (!OPEN.has(o.status)) {
          throw new ConflictException({
            code: 'BILL_NOT_OPEN',
            message: `A ${o.status} order has no bill to print; print its receipt instead.`,
          });
        }
        const { snap, hash } = await this.snapshotOf(tx, orderId);
        if (snap.lines.length === 0) {
          throw new ConflictException({
            code: 'BILL_EMPTY',
            message: 'There is nothing on this bill yet',
          });
        }
        const last = await tx.billPrint.findFirst({
          where: { orderId },
          orderBy: { version: 'desc' },
        });
        let bill = last;
        let made: 'FIRST' | 'NEW_VERSION' | 'AGAIN' = 'AGAIN';
        if (!last || last.linesHash !== hash) {
          made = last ? 'NEW_VERSION' : 'FIRST';
          bill = await tx.billPrint.create({
            data: {
              orgId: ctx.organizationId,
              branchId: ctx.branchId,
              orderId,
              billNumber: last?.billNumber ?? (await allocateNumber(tx, 'bill', ctx.branchId)),
              version: (last?.version ?? 0) + 1,
              total: new Decimal(snap.total),
              linesHash: hash,
              snapshot: snap as unknown as Prisma.InputJsonValue,
              printedById: actor.id,
            },
          });
        }
        const job = await tx.printJob.create({
          data: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            station,
            kind: 'BILL',
            documentId: bill!.id,
            orderId,
            requestedById: actor.id,
          },
        });
        await this.alerts.clear(tx, ctx, 'BILL_CHANGED', 'Order', orderId, 'bill printed again');
        return { bill: bill!, job, made };
      },
      { timeout: 20_000, maxWait: 20_000 },
    );
    await this.audit.log({
      actorUserId: actor.id,
      action: res.made === 'AGAIN' ? 'BILL_REPRINTED' : 'BILL_PRINTED',
      entityType: 'BillPrint',
      entityId: res.bill.id,
      metadata: {
        branchId: ctx.branchId,
        orderId,
        billNumber: res.bill.billNumber,
        version: res.bill.version,
        total: res.bill.total.toFixed(2),
        station,
      },
    });
    return {
      bill: {
        id: res.bill.id,
        billNumber: res.bill.billNumber,
        version: res.bill.version,
        total: res.bill.total.toFixed(2),
        replacesVersion: res.bill.version > 1 ? res.bill.version - 1 : null,
        made: res.made,
      },
      job: this.jobView(res.job, {
        billNumber: res.bill.billNumber,
        version: res.bill.version,
        total: res.bill.total.toFixed(2),
      }),
    };
  }

  /** POST /api/pos/orders/:id/receipt/print — the receipt of a paid bill. */
  async printReceipt(ctx: Ctx, actor: ActorLike, orderId: string, station = 'RECEIPT') {
    const o = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!o) throw new NotFoundException('Order not found');
    assertWaiterOrderOwnership(actor as any, o);
    if (o.status !== 'CLOSED') {
      throw new ConflictException({
        code: 'NOT_PAID',
        message: 'A receipt is printed once the bill is paid; print the bill instead.',
      });
    }
    const job = await this.prisma.printJob.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        station,
        kind: 'RECEIPT',
        documentId: orderId,
        orderId,
        requestedById: actor.id,
      },
    });
    await this.audit.log({
      actorUserId: actor.id,
      action: 'RECEIPT_PRINT_QUEUED',
      entityType: 'Order',
      entityId: orderId,
      metadata: { branchId: ctx.branchId, jobId: job.id, station },
    });
    return { job: this.jobView(job) };
  }

  // ── Documents ──

  private async header(ctx: Ctx): Promise<{ lines: string[]; footer: string | null }> {
    const [s, branch, org] = await Promise.all([
      this.prisma.orgSettings.findUnique({ where: { orgId: ctx.organizationId } }),
      this.prisma.branch.findUnique({ where: { id: ctx.branchId } }),
      this.prisma.organization.findUnique({ where: { id: ctx.organizationId } }),
    ]);
    const fromSettings = s?.receiptHeader
      ?.split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const lines =
      fromSettings && fromSettings.length
        ? fromSettings
        : [org?.name, branch?.name, branch?.address, branch?.phone].filter(
            (x): x is string => !!x && x.trim().length > 0,
          );
    return { lines, footer: s?.receiptFooter ?? null };
  }

  private textLines(
    head: { lines: string[]; footer: string | null },
    title: string,
    meta: string[],
    snap: Snapshot,
    extra: string[],
  ): string[] {
    const rule = '-'.repeat(CHARS_PER_LINE);
    const out: string[] = [];
    for (const h of head.lines) out.push(`**${centre(h)}`);
    out.push(rule, `**${centre(title)}`, ...meta, rule);
    for (const l of snap.lines) {
      out.push(row(`${l.quantity} x ${l.name}`, ugx(l.amount).replace('UGX ', '')));
      if (l.quantity > 1) out.push(`    @ ${ugx(l.unitPrice)}`);
    }
    out.push(rule, row('Subtotal', ugx(snap.subtotal)));
    if (new Decimal(snap.discount).gt(0)) out.push(row('Discount', `-${ugx(snap.discount)}`));
    if (new Decimal(snap.serviceCharge).gt(0))
      out.push(row('Service charge', ugx(snap.serviceCharge)));
    if (new Decimal(snap.tax).gt(0)) out.push(row('Tax', ugx(snap.tax)));
    out.push(`**${row('Total', ugx(snap.total))}`, ...extra, rule);
    if (head.footer) out.push(...head.footer.split('\n').map((l) => centre(l.trim())));
    return out;
  }

  private html(title: string, lines: string[]): string {
    const body = lines
      .map((l) =>
        l.startsWith('**')
          ? `<div class="b">${esc(l.slice(2))}</div>`
          : `<div>${esc(l) || '&nbsp;'}</div>`,
      )
      .join('\n');
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
@page { size: 80mm auto; margin: 0; }
html, body { margin: 0; padding: 0; background: #fff; color: #000; }
body { width: 80mm; padding: 4mm; box-sizing: border-box; font: 12px/1.3 "Courier New", Courier, monospace; }
div { white-space: pre; overflow: hidden; }
.b { font-weight: 700; }
</style></head>
<body>
${body}
</body></html>
`;
  }

  /** GET /api/print/bills/:billPrintId?format=html|pdf */
  async billDocument(ctx: Ctx, billPrintId: string, format: 'html' | 'pdf') {
    const b = await this.prisma.billPrint.findFirst({
      where: { id: billPrintId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!b) throw new NotFoundException('Bill not found');
    const snap = b.snapshot as unknown as Snapshot;
    const meta = [
      row('Bill', b.billNumber),
      row('Version', String(b.version)),
      ...(b.version > 1 ? [`Bill changed: replaces version ${b.version - 1}`] : []),
      row('Order', snap.orderNumber),
      ...(snap.table ? [row('Table', snap.table)] : []),
      ...(snap.server ? [row('Served by', snap.server)] : []),
      row('Printed', kampala(b.createdAt)),
    ];
    const title = `Bill ${b.billNumber} v${b.version}`;
    const lines = this.textLines(await this.header(ctx), 'BILL', meta, snap, ['Not a receipt']);
    return format === 'pdf' ? pdf80mm(lines, title) : this.html(title, lines);
  }

  /** GET /api/print/receipts/:orderId?format=html|pdf */
  async receiptDocument(ctx: Ctx, orderId: string, format: 'html' | 'pdf') {
    const o = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!o) throw new NotFoundException('Receipt not found');
    if (o.status !== 'CLOSED') {
      throw new ConflictException({ code: 'NOT_PAID', message: 'This bill is not paid yet' });
    }
    const { snap } = await this.snapshotOf(this.prisma, orderId);
    const [bill, payments, tips, refunds] = await Promise.all([
      this.prisma.billPrint.findFirst({ where: { orderId }, orderBy: { version: 'desc' } }),
      this.prisma.payment.findMany({
        where: { orderId, status: { in: ['COMPLETED', 'REFUNDED'] } },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.tip.findMany({ where: { orderId } }),
      this.prisma.refund.findMany({
        where: { orderId, status: 'COMPLETED' },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    // RF S8 (widens T13 should-fix 6): every payment taken counts toward the bill, and every
    // completed refund prints as its own line under the payment it came from. A payment handed
    // back in full shows as refunded, never as paid; a part refund shows both lines. "Still to
    // pay" is only what was never taken, so a refunded bill never asks for its total again.
    const taken = payments.reduce((t, p) => t.add(p.amount), new Decimal(0));
    const handedBack = refunds.reduce((t, r) => t.add(r.amount), new Decimal(0));
    const extra: string[] = [];
    for (const p of payments) {
      const ref = p.externalTransactionId ? ` ...${p.externalTransactionId.slice(-4)}` : '';
      const back = refunds.filter((r) => r.paymentId === p.id);
      const backSum = back.reduce((t, r) => t.add(r.amount), new Decimal(0));
      if (p.status === 'REFUNDED' && (back.length === 0 || backSum.gte(p.amount))) {
        extra.push(row(`Refunded ${p.method}${ref}`, `-${ugx(p.amount)}`));
        continue;
      }
      extra.push(row(`Paid ${p.method}${ref}`, ugx(p.amount)));
      for (const r of back) extra.push(row(`Refunded ${p.method}${ref}`, `-${ugx(r.amount)}`));
    }
    if (handedBack.gt(0))
      extra.push(row('Kept after refunds', ugx(Decimal.max(taken.sub(handedBack), 0))));
    const change = (o.metadata as { changeDue?: string } | null)?.changeDue;
    if (change && new Decimal(change).gt(0)) extra.push(row('Change', ugx(change)));
    for (const t of tips) extra.push(row(`Tip ${t.method}`, ugx(t.amount)));
    if (taken.lt(o.total)) extra.push(row('Still to pay', ugx(new Decimal(o.total).sub(taken))));
    const meta = [
      row('Receipt', o.orderNumber),
      ...(bill ? [row('Bill', `${bill.billNumber} v${bill.version}`)] : []),
      ...(snap.table ? [row('Table', snap.table)] : []),
      ...(snap.server ? [row('Served by', snap.server)] : []),
      row('Paid', kampala(payments[payments.length - 1]?.createdAt ?? o.updatedAt)),
    ];
    const title = `Receipt ${o.orderNumber}`;
    const lines = this.textLines(await this.header(ctx), 'RECEIPT', meta, snap, extra);
    return format === 'pdf' ? pdf80mm(lines, title) : this.html(title, lines);
  }

  /** A waiter prints only her own table's papers (as she writes only her own orders). */
  private async assertMayPrint(ctx: Ctx, actor: ActorLike, orderId: string) {
    const o = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
      select: { userId: true },
    });
    if (!o) throw new NotFoundException('Order not found');
    assertWaiterOrderOwnership(actor as any, o);
  }

  // ── Jobs ──

  /**
   * J1 (T14 asked): the bill a BILL job printed (its number, version and total), so the queue
   * says which paper it was. A job's documentId is its BillPrint; an "again" copy points at the
   * same BillPrint, so its figures stay those of the paper.
   */
  private async billsOf(jobs: PrintJob[]) {
    const ids = jobs.filter((j) => j.kind === 'BILL').map((j) => j.documentId);
    if (ids.length === 0) return new Map<string, BillFigures>();
    const rows = await this.prisma.billPrint.findMany({
      where: { id: { in: ids } },
      select: { id: true, billNumber: true, version: true, total: true },
    });
    return new Map<string, BillFigures>(
      rows.map((b) => [
        b.id,
        { billNumber: b.billNumber, version: b.version, total: b.total.toFixed(2) },
      ]),
    );
  }

  private async jobViews(jobs: PrintJob[]) {
    const bills = await this.billsOf(jobs);
    return jobs.map((j) => this.jobView(j, bills.get(j.documentId)));
  }

  private jobView(j: PrintJob, bill?: BillFigures) {
    const doc =
      j.kind === 'BILL'
        ? `/api/print/bills/${j.documentId}`
        : `/api/print/receipts/${j.documentId}`;
    return {
      billNumber: bill?.billNumber ?? null,
      version: bill?.version ?? null,
      total: bill?.total ?? null,
      id: j.id,
      station: j.station,
      kind: j.kind,
      status: j.status,
      attempts: j.attempts,
      lastError: j.lastError,
      orderId: j.orderId,
      documentId: j.documentId,
      copyOfJobId: j.copyOfJobId,
      html: `${doc}?format=html`,
      pdf: `${doc}?format=pdf`,
      createdAt: j.createdAt,
      printedAt: j.printedAt,
    };
  }

  /** GET /api/print-jobs?station=&status= — a station's queue, oldest first. */
  async list(ctx: Ctx, station?: string, status?: string) {
    const statuses = ['QUEUED', 'PRINTING', 'PRINTED', 'FAILED'];
    if (status && !statuses.includes(status)) {
      throw new BadRequestException(`status must be one of ${statuses.join(', ')}`);
    }
    const rows = await this.prisma.printJob.findMany({
      where: {
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
        ...(station ? { station } : {}),
        ...(status ? { status: status as any } : {}),
      },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    return { data: await this.jobViews(rows), total: rows.length };
  }

  /** POST /api/print-jobs/next?station= — the station takes its oldest waiting job (or none). */
  async next(ctx: Ctx, actor: ActorLike, station: string) {
    if (!station) throw new BadRequestException('Name the station: ?station=');
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      UPDATE "print_jobs" SET "status" = 'PRINTING', "claimed_by_id" = ${actor.id},
             "updated_at" = (now() AT TIME ZONE 'UTC')
       WHERE "id" = (
         SELECT "id" FROM "print_jobs"
          WHERE "branch_id" = ${ctx.branchId} AND "station" = ${station}
            -- RF S7: a job whose taker went quiet for 2 minutes (a station that died mid-print)
            -- is a waiting job again: the lease ran out.
            AND ("status" = 'QUEUED'
                 OR ("status" = 'PRINTING'
                     AND "updated_at" < (now() AT TIME ZONE 'UTC') - interval '2 minutes'))
          ORDER BY "created_at" ASC
          FOR UPDATE SKIP LOCKED
          LIMIT 1)
      RETURNING "id"`;
    if (rows.length === 0) return { job: null };
    const [job] = await this.jobViews([
      await this.prisma.printJob.findUniqueOrThrow({ where: { id: rows[0].id } }),
    ]);
    return { job };
  }

  private async move(
    ctx: Ctx,
    actor: ActorLike,
    id: string,
    from: string[],
    data: Prisma.PrintJobUpdateManyMutationInput,
    action: string,
    onlyClaimer = false,
  ) {
    const j = await this.prisma.printJob.findFirst({
      where: { id, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!j) throw new NotFoundException('Print job not found');
    // T13 (review should-fix 5): a job taken by one station is said printed or failed only by the
    // one who took it.
    if (onlyClaimer && j.claimedById && j.claimedById !== actor.id) {
      throw new ConflictException({
        code: 'JOB_TAKEN_BY_ANOTHER',
        message: 'Another station took this job; it says printed or failed',
      });
    }
    // RF S7: who may say printed or failed is part of the guarded write itself: the station that
    // took the job (PRINTING, claimed by it), or the device that asked for it printing it itself
    // (still QUEUED, asked by it). Nobody else, whatever they can read.
    const who: Prisma.PrintJobWhereInput = onlyClaimer
      ? {
          OR: [
            { status: 'PRINTING', claimedById: actor.id },
            { status: 'QUEUED', requestedById: actor.id },
          ],
        }
      : { status: { in: from as any } };
    const done = await this.prisma.printJob.updateMany({
      where: { id, ...who },
      data,
    });
    if (done.count !== 1 && onlyClaimer && ['PRINTING', 'QUEUED'].includes(j.status)) {
      throw new ConflictException({
        code: 'JOB_TAKEN_BY_ANOTHER',
        message:
          'Only the station that took this job, or the device that asked for it, says it printed',
        status: j.status,
      });
    }
    if (done.count !== 1) {
      throw new ConflictException({
        code: 'JOB_STATE',
        message: `This job is ${j.status}`,
        status: j.status,
      });
    }
    await this.audit.log({
      actorUserId: actor.id,
      action,
      entityType: 'PrintJob',
      entityId: id,
      metadata: { branchId: ctx.branchId, kind: j.kind, station: j.station, orderId: j.orderId },
    });
    return { job: this.jobView(await this.prisma.printJob.findUniqueOrThrow({ where: { id } })) };
  }

  /** POST /api/print-jobs/:id/printed — the paper came out. */
  printed(ctx: Ctx, actor: ActorLike, id: string) {
    return this.move(
      ctx,
      actor,
      id,
      ['PRINTING', 'QUEUED'],
      { status: 'PRINTED', printedAt: new Date() },
      'PRINT_JOB_PRINTED',
      true,
    );
  }

  /** POST /api/print-jobs/:id/failed {error} — the paper did not come out (no roll, jammed). */
  failed(ctx: Ctx, actor: ActorLike, id: string, error: string) {
    return this.move(
      ctx,
      actor,
      id,
      ['PRINTING', 'QUEUED'],
      { status: 'FAILED', lastError: error?.slice(0, 300) || 'failed', attempts: { increment: 1 } },
      'PRINT_JOB_FAILED',
      true,
    );
  }

  /** POST /api/print-jobs/:id/retry — a failed job goes back to the queue. */
  retry(ctx: Ctx, actor: ActorLike, id: string) {
    return this.move(
      ctx,
      actor,
      id,
      ['FAILED'],
      { status: 'QUEUED', claimedById: null },
      'PRINT_JOB_RETRIED',
    );
  }

  /** POST /api/print-jobs/:id/again — print the same paper again (a new job, the same document). */
  async again(ctx: Ctx, actor: ActorLike, id: string) {
    const j = await this.prisma.printJob.findFirst({
      where: { id, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!j) throw new NotFoundException('Print job not found');
    if (j.orderId) await this.assertMayPrint(ctx, actor, j.orderId);
    // T15 (RF probe "print again of an old bill version"): a bill is printed again as it stands
    // now. If the bill changed since this job, that is a new version (with its own number line),
    // never the old paper with a lower total.
    if (j.kind === 'BILL' && j.orderId) {
      const [{ hash }, printed] = await Promise.all([
        this.snapshotOf(this.prisma, j.orderId),
        j.documentId
          ? this.prisma.billPrint.findUnique({ where: { id: j.documentId } })
          : Promise.resolve(null),
      ]);
      if (!printed || printed.linesHash !== hash) {
        return this.printBill(ctx, actor, j.orderId, j.station);
      }
    }
    const copy = await this.prisma.printJob.create({
      data: {
        orgId: j.orgId,
        branchId: j.branchId,
        station: j.station,
        kind: j.kind,
        documentId: j.documentId,
        orderId: j.orderId,
        copyOfJobId: j.id,
        requestedById: actor.id,
      },
    });
    await this.audit.log({
      actorUserId: actor.id,
      action: j.kind === 'BILL' ? 'BILL_REPRINTED' : 'RECEIPT_REPRINTED',
      entityType: 'PrintJob',
      entityId: copy.id,
      metadata: { branchId: ctx.branchId, copyOf: j.id, orderId: j.orderId },
    });
    return { job: this.jobView(copy) };
  }
}
