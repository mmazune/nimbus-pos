import {
  Injectable,
  NotFoundException,
  BadRequestException,
  NotImplementedException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { ReportType, ReportRunStatus, ExportFormat } from '@prisma/client';
import * as crypto from 'crypto';
import * as path from 'path';
import * as fs from 'fs';

/** Report catalog entry shape returned by GET /reports/catalog */
export interface CatalogEntry {
  key: string;
  title: string;
  description: string;
  /** MOVED (K4): no longer generated here; `reportBook` names the report that answers it now. */
  status: 'IMPLEMENTED' | 'CONDITIONAL' | 'PENDING_LATER' | 'MOVED';
  formats: string[];
  permission: string;
  dependencyMilestone?: string;
  notes?: string;
  reportBook?: string | null;
}

/**
 * K4 part 4: the 24 old generators were removed (no screen called them). Each catalogue entry
 * stays, marked MOVED, with the report-book key that answers the same question, or null where
 * the book has no such report yet. Runs made before stay readable and exportable.
 */
export const MOVED_TO_REPORT_BOOK: Record<string, string | null> = {
  SHIFT_END: 'till',
  DAILY_SALES: 'day',
  PAYMENT_MIX: 'payments-by-method',
  TOP_ITEMS: 'sales-by-item',
  SALES_BY_CATEGORY: null,
  SALES_BY_HOUR: 'sales-by-hour',
  OPEN_CLOSED_ORDERS: null,
  DISCOUNTS_SUMMARY: 'discounts',
  VOIDS_SUMMARY: 'voids',
  REFUNDS_SUMMARY: 'refunds',
  CASH_VARIANCE: 'till',
  CASH_MOVEMENTS: 'till',
  STOCK_VARIANCE: 'count-differences',
  WASTAGE_SUMMARY: 'waste',
  LOW_STOCK: 'to-buy',
  RESERVATION_SUMMARY: 'bookings',
  RESERVATION_DEPOSITS: 'reservation-deposits',
  RESERVATION_NO_SHOWS: 'no-shows',
  EVENT_SUMMARY: 'event-summary',
  EVENT_BOOKINGS: 'event-bookings',
  EVENT_CHECKINS: 'event-check-ins',
  ANOMALY_SUMMARY: 'exceptions',
  HIGH_RISK_ACTORS: null,
  STAFF_OPERATIONS: null,
};

@Injectable()
export class ReportsService {
  private readonly exportDir: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {
    this.exportDir = path.resolve(process.cwd(), 'exports');
    if (!fs.existsSync(this.exportDir)) {
      fs.mkdirSync(this.exportDir, { recursive: true });
    }
  }

  // ═══════════════════════════════════════════
  //  REPORT CATALOG
  // ═══════════════════════════════════════════

  getReportCatalog(): CatalogEntry[] {
    return this.catalogEntries().map((e) => {
      if (!(e.key in MOVED_TO_REPORT_BOOK)) return e;
      const to = MOVED_TO_REPORT_BOOK[e.key];
      return {
        ...e,
        status: 'MOVED',
        reportBook: to,
        notes: to
          ? `No longer generated here. Answered by the report book: GET /api/report-book/${to}.`
          : 'No longer generated here, and the report book has no such report yet.',
      };
    });
  }

  private catalogEntries(): CatalogEntry[] {
    return [
      // A) Core Sales / Revenue
      {
        key: 'SHIFT_END',
        title: 'Shift-End Report',
        description: 'Shift/till counts, gross/net sales, payment breakdown, refunds, safe drops',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:shift-end:generate',
      },
      {
        key: 'DAILY_SALES',
        title: 'Daily Sales Report',
        description: 'Gross/net sales, tax, discounts, order count, AOV, payment mix',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:daily-sales:generate',
      },
      {
        key: 'PAYMENT_MIX',
        title: 'Payment Mix Report',
        description: 'Payment method breakdown with amounts, counts, percentages',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:payment-mix:generate',
      },
      {
        key: 'TOP_ITEMS',
        title: 'Top Items Report',
        description: 'Top-N items by quantity sold and gross sales contribution',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:top-items:generate',
      },
      {
        key: 'SALES_BY_CATEGORY',
        title: 'Sales by Category / PMIX Report',
        description: 'Sales breakdown by menu category with percentages',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:sales-by-category:generate',
      },
      {
        key: 'SALES_BY_HOUR',
        title: 'Sales by Hour / Daypart Report',
        description: 'Hourly sales distribution with peak identification',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:sales-by-hour:generate',
      },
      {
        key: 'OPEN_CLOSED_ORDERS',
        title: 'Open vs Closed Orders Summary',
        description: 'Order status distribution with value totals',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:daily-sales:generate',
        notes: 'Uses daily-sales permission',
      },

      // B) Discount / Void / Refund
      {
        key: 'DISCOUNTS_SUMMARY',
        title: 'Discounts Summary Report',
        description: 'All discounts by type, status, actor with amounts',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:discounts:generate',
      },
      {
        key: 'VOIDS_SUMMARY',
        title: 'Voids Summary Report',
        description: 'Voided orders by actor with value totals',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:voids:generate',
      },
      {
        key: 'REFUNDS_SUMMARY',
        title: 'Refunds Summary Report',
        description: 'Refund breakdown by status, actor with amounts',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:refunds:generate',
      },

      // C) Cash / Till / Shift Control
      {
        key: 'CASH_VARIANCE',
        title: 'Till Cash Variance Report',
        description: 'Till reconciliation variance by operator',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:cash-variance:generate',
      },
      {
        key: 'CASH_MOVEMENTS',
        title: 'Cash Movements Report',
        description: 'Cash movement breakdown by type (safe drops, pickups, etc.)',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:cash-movements:generate',
      },

      // D) Inventory / Stock Control
      {
        key: 'STOCK_VARIANCE',
        title: 'Stock Variance Report',
        description: 'Positive/negative adjustments, net change per item',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:stock-variance:generate',
      },
      {
        key: 'WASTAGE_SUMMARY',
        title: 'Wastage / Shrinkage Report',
        description: 'Negative stock adjustments with estimated cost impact',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:wastage:generate',
      },
      {
        key: 'LOW_STOCK',
        title: 'Low Stock / Reorder Report',
        description: 'Items below reorder point with current stock levels',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:low-stock:generate',
      },

      // E) Reservation / Deposit
      {
        key: 'RESERVATION_SUMMARY',
        title: 'Reservations Summary Report',
        description: 'Reservation counts by status, party sizes, conversion rate',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:reservations:generate',
      },
      {
        key: 'RESERVATION_DEPOSITS',
        title: 'Reservation Deposits Report',
        description: 'Deposit amounts by status with totals',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:reservations:generate',
      },
      {
        key: 'RESERVATION_NO_SHOWS',
        title: 'No-Show / Cancellation Report',
        description: 'No-show and cancellation counts with rates',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:reservations:generate',
      },

      // F) Event / Ticketing
      {
        key: 'EVENT_SUMMARY',
        title: 'Event Summary Report',
        description: 'Events by status, capacity utilization, sold/checked-in counts',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:events:generate',
      },
      {
        key: 'EVENT_BOOKINGS',
        title: 'Event Bookings Report',
        description: 'Booking breakdown by status with revenue and quantity',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:events:generate',
      },
      {
        key: 'EVENT_CHECKINS',
        title: 'Event Check-Ins Report',
        description: 'Check-in / denied-check-in counts by status',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:events:generate',
      },

      // G) Risk / Anomaly
      {
        key: 'ANOMALY_SUMMARY',
        title: 'Anomaly Summary Report',
        description: 'Anomaly totals by status, severity, type',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:anomaly-summary:generate',
      },
      {
        key: 'HIGH_RISK_ACTORS',
        title: 'High-Risk Actors Report',
        description: 'Staff with most anomaly events, severity breakdown',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:anomaly-summary:generate',
      },

      // H) Staff Operations
      {
        key: 'STAFF_OPERATIONS',
        title: 'Staff Operations Report',
        description: 'Per-staff sales, refunds, voids, discounts handled',
        status: 'IMPLEMENTED',
        formats: ['CSV'],
        permission: 'pos:reports:staff-operations:generate',
      },

      // ── CONDITIONAL (implemented only if source data is reliable) ──
      {
        key: 'MENU_ENGINEERING',
        title: 'Menu Engineering Report',
        description: 'Margin vs popularity analysis using recipe cost + sales data',
        status: 'CONDITIONAL',
        formats: ['CSV'],
        permission: 'pos:reports:sales-by-category:generate',
        notes: 'Depends on M8 recipe costing data quality. Not all items may have cost data.',
      },

      // ── PENDING LATER ──
      {
        key: 'CUSTOMER_FEEDBACK',
        title: 'Customer Feedback Trends',
        description: 'Feedback trends, NPS, complaint themes',
        status: 'PENDING_LATER',
        formats: ['CSV'],
        permission: 'pos:reports:history:read',
        dependencyMilestone: 'M25 — Customer Feedback + NPS + QR Follow-up',
      },
      {
        key: 'DOCUMENT_EXPORT_PACKS',
        title: 'Document Export Packs',
        description: 'Invoice/receipt attachment bundles, evidence bundles',
        status: 'PENDING_LATER',
        formats: ['CSV'],
        permission: 'pos:reports:history:read',
        dependencyMilestone: 'M26 — Documents + Uploads + Attachments',
      },
      {
        key: 'LABOR_HOURS',
        title: 'Labor Hours Report',
        description: 'Attendance, overtime, leave, shift hours worked',
        status: 'PENDING_LATER',
        formats: ['CSV'],
        permission: 'pos:reports:history:read',
        dependencyMilestone: 'M27-M30 — HR / Attendance / Scheduling / Payroll',
      },
      {
        key: 'PAYROLL_SUMMARY',
        title: 'Payroll Run Summary',
        description: 'Pay periods, gross/net pay, deductions, tax',
        status: 'PENDING_LATER',
        formats: ['CSV'],
        permission: 'pos:reports:history:read',
        dependencyMilestone: 'M30 — Payroll Engine + Pay Runs + Payslips',
      },
      {
        key: 'PROFIT_AND_LOSS',
        title: 'P&L / Income Statement',
        description: 'Revenue, expenses, net income by period',
        status: 'PENDING_LATER',
        formats: ['CSV'],
        permission: 'pos:reports:history:read',
        dependencyMilestone: 'M32-M37 — Accounting Foundation + GL + AP/AR',
      },
      {
        key: 'BALANCE_SHEET',
        title: 'Balance Sheet',
        description: 'Assets, liabilities, equity snapshot',
        status: 'PENDING_LATER',
        formats: ['CSV'],
        permission: 'pos:reports:history:read',
        dependencyMilestone: 'M32-M37 — Accounting Foundation + GL + AP/AR',
      },
      {
        key: 'CASH_FLOW',
        title: 'Cash Flow Statement',
        description: 'Operating, investing, financing cash flow',
        status: 'PENDING_LATER',
        formats: ['CSV'],
        permission: 'pos:reports:history:read',
        dependencyMilestone: 'M32-M37 — Accounting Foundation + GL + AP/AR',
      },
      {
        key: 'AP_AGING',
        title: 'Accounts Payable Aging',
        description: 'Vendor bills by aging bucket',
        status: 'PENDING_LATER',
        formats: ['CSV'],
        permission: 'pos:reports:history:read',
        dependencyMilestone: 'M34 — Accounts Payable',
      },
      {
        key: 'AR_AGING',
        title: 'Accounts Receivable Aging',
        description: 'Customer invoices by aging bucket',
        status: 'PENDING_LATER',
        formats: ['CSV'],
        permission: 'pos:reports:history:read',
        dependencyMilestone: 'M35 — Accounts Receivable',
      },
      {
        key: 'BUDGET_VS_ACTUAL',
        title: 'Budget vs Actual',
        description: 'Planned vs actual by GL account and cost center',
        status: 'PENDING_LATER',
        formats: ['CSV'],
        permission: 'pos:reports:history:read',
        dependencyMilestone: 'M37 — Budgets + Forecasts',
      },
      {
        key: 'FRANCHISE_ROLLUP',
        title: 'Franchise / Multi-Branch Consolidation',
        description: 'Branch league tables, consolidated KPIs',
        status: 'PENDING_LATER',
        formats: ['CSV'],
        permission: 'pos:reports:history:read',
        dependencyMilestone: 'M38 — Franchise + Multi-Branch Suite',
      },
      {
        key: 'SCHEDULED_DIGEST',
        title: 'Scheduled Report Digest',
        description: 'Daily/weekly automated report delivery to owners',
        status: 'PENDING_LATER',
        formats: ['CSV'],
        permission: 'pos:reports:history:read',
        dependencyMilestone: 'M40 — Alerts + Digests + Real-Time Owner Views',
      },
    ];
  }

  // ═══════════════════════════════════════════
  //  LIST / HISTORY / EXPORT
  // ═══════════════════════════════════════════

  async listReports(
    orgId: string,
    branchId: string | null,
    query: { reportType?: ReportType; status?: ReportRunStatus; page?: number; pageSize?: number },
  ) {
    const page = Number(query.page) || 1;
    const pageSize = Number(query.pageSize) || 20;
    const where: any = { orgId };
    if (branchId) where.branchId = branchId;
    if (query.reportType) where.reportType = query.reportType;
    if (query.status) where.status = query.status;
    const [data, total] = await Promise.all([
      this.prisma.reportRun.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { exportArtifacts: true },
      }),
      this.prisma.reportRun.count({ where }),
    ]);
    return { data, total, page, pageSize };
  }

  async getReportById(orgId: string, reportId: string) {
    const run = await this.prisma.reportRun.findFirst({
      where: { id: reportId, orgId },
      include: { exportArtifacts: true },
    });
    if (!run) throw new NotFoundException('Report run not found');
    return run;
  }

  // ── Export Artifact Creation ──

  async createExport(
    orgId: string,
    branchId: string | null,
    generatedById: string,
    reportRunId: string,
    format: ExportFormat,
  ) {
    // C-01 (NG-01 / MP0-03): PDF export used to write a PLAIN-TEXT file, stamp it
    // `application/pdf` and mark the artifact READY — a fabricated success. The fake is
    // gone. Until a real renderer exists (owner decision OD-10) a PDF request is refused
    // honestly, BEFORE any artifact row is created, so no PENDING/FAILED record and no
    // file are left behind.
    if (format !== 'CSV') {
      throw new NotImplementedException(
        `Export format "${format}" is not supported. Nimbus does not have a PDF renderer; ` +
          'the previous PDF export produced a plain-text file with a .pdf extension and has been ' +
          'withdrawn. Use format "CSV".',
      );
    }

    const run = await this.prisma.reportRun.findFirst({ where: { id: reportRunId, orgId } });
    if (!run) throw new NotFoundException('Report run not found');
    if (run.status !== 'COMPLETED')
      throw new BadRequestException('Can only export completed reports');

    const mimeType = 'text/csv';
    const ext = 'csv';
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `${run.reportType.toLowerCase()}_${timestamp}.${ext}`;
    const storagePath = path.join(this.exportDir, fileName);

    const artifact = await this.prisma.exportArtifact.create({
      data: {
        orgId,
        branchId: branchId ?? run.branchId,
        reportRunId,
        format,
        status: 'PENDING',
        fileName,
        mimeType,
        storagePath,
        generatedById,
      },
    });

    await this.audit.log({
      actorUserId: generatedById,
      action: 'EXPORT_ARTIFACT_CREATED',
      entityType: 'ExportArtifact',
      entityId: artifact.id,
      metadata: {
        reportRunId,
        format,
        // C-28: this used to omit branchId entirely, making the event structurally
        // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
        // ANDs `metadata.branchId = X-Branch-Id`).
        branchId: artifact.branchId ?? null,
      },
    });

    try {
      const content = this.generateExportContent(run, format);
      fs.writeFileSync(storagePath, content);
      const stats = fs.statSync(storagePath);
      const hash = crypto.createHash('sha256').update(content).digest('hex');

      const updated = await this.prisma.exportArtifact.update({
        where: { id: artifact.id },
        data: { status: 'READY', readyAt: new Date(), fileSizeBytes: stats.size, checksum: hash },
      });

      await this.audit.log({
        actorUserId: generatedById,
        action: 'EXPORT_ARTIFACT_READY',
        entityType: 'ExportArtifact',
        entityId: artifact.id,
        metadata: {
          fileName,
          fileSizeBytes: stats.size,
          // C-28: see EXPORT_ARTIFACT_CREATED above.
          branchId: artifact.branchId ?? null,
        },
      });

      return updated;
    } catch (err) {
      await this.prisma.exportArtifact.update({
        where: { id: artifact.id },
        data: { status: 'FAILED', failedAt: new Date(), failureReason: (err as Error).message },
      });
      throw err;
    }
  }

  // ── Export Content Generation ──

  /**
   * C-01: CSV is the only format Nimbus can actually produce. `createExport` refuses
   * anything else with a 501 before reaching this point; the guard here keeps that true
   * for any future caller.
   */
  private generateExportContent(run: any, format: ExportFormat): string {
    const summary = run.summary ?? {};
    if (format !== 'CSV') {
      throw new NotImplementedException(`Export format "${format}" is not supported`);
    }
    return this.generateCsv(run.reportType, summary);
  }

  private generateCsv(reportType: string, summary: any): string {
    const lines: string[] = [];
    switch (reportType) {
      case 'SHIFT_END':
        lines.push('Metric,Value');
        lines.push(`Shift Count,${summary.shiftCount ?? 0}`);
        lines.push(`Till Count,${summary.tillCount ?? 0}`);
        lines.push(`Gross Sales,${summary.grossSales ?? '0'}`);
        lines.push(`Net Sales,${summary.netSales ?? '0'}`);
        lines.push(`Tax Total,${summary.taxTotal ?? '0'}`);
        lines.push(`Discount Total,${summary.discountTotal ?? '0'}`);
        lines.push(`Order Count,${summary.orderCount ?? 0}`);
        lines.push(`Refund Total,${summary.refundTotal ?? '0'}`);
        lines.push(`Refund Count,${summary.refundCount ?? 0}`);
        lines.push(`Safe Drop Total,${summary.safeDropTotal ?? '0'}`);
        if (summary.paymentBreakdown) {
          for (const [method, amount] of Object.entries(summary.paymentBreakdown))
            lines.push(`Payment (${method}),${amount}`);
        }
        break;
      case 'DAILY_SALES':
        lines.push('Metric,Value');
        lines.push(`Gross Sales,${summary.grossSales ?? '0'}`);
        lines.push(`Net Sales,${summary.netSales ?? '0'}`);
        lines.push(`Tax Total,${summary.taxTotal ?? '0'}`);
        lines.push(`Discount Total,${summary.discountTotal ?? '0'}`);
        lines.push(`Order Count,${summary.orderCount ?? 0}`);
        lines.push(`Avg Order Value,${summary.avgOrderValue ?? '0'}`);
        lines.push(`Refund Total,${summary.refundTotal ?? '0'}`);
        lines.push(`Refund Count,${summary.refundCount ?? 0}`);
        if (summary.paymentBreakdown) {
          for (const [method, amount] of Object.entries(summary.paymentBreakdown))
            lines.push(`Payment (${method}),${amount}`);
        }
        break;
      case 'PAYMENT_MIX':
        lines.push('Method,Amount,Count,Percentage');
        if (summary.breakdown)
          for (const row of summary.breakdown)
            lines.push(`${row.method},${row.amount},${row.count},${row.percentage}%`);
        lines.push(`Total,${summary.totalAmount ?? '0'},,`);
        break;
      case 'TOP_ITEMS':
        lines.push('Rank,Item,Quantity Sold,Gross Sales');
        if (summary.topItems)
          summary.topItems.forEach((item: any, idx: number) =>
            lines.push(`${idx + 1},${item.name},${item.quantitySold},${item.grossSales}`),
          );
        break;
      case 'SALES_BY_CATEGORY':
        lines.push('Category,Quantity Sold,Gross Sales,Line Items,Percentage');
        if (summary.categories)
          for (const c of summary.categories)
            lines.push(
              `${c.categoryName},${c.quantitySold},${c.grossSales},${c.lineItems},${c.percentage}%`,
            );
        lines.push(`Total,,${summary.totalSales ?? '0'},,`);
        break;
      case 'SALES_BY_HOUR':
        lines.push('Hour,Order Count,Sales');
        if (summary.hourlyBreakdown)
          for (const h of summary.hourlyBreakdown)
            lines.push(`${h.label},${h.orderCount},${h.sales}`);
        lines.push(`Peak Hour,${summary.peakHour ?? ''},${summary.peakSales ?? '0'}`);
        break;
      case 'OPEN_CLOSED_ORDERS':
        lines.push('Status,Count,Total Value');
        if (summary.breakdown)
          for (const b of summary.breakdown) lines.push(`${b.status},${b.count},${b.totalValue}`);
        break;
      case 'DISCOUNTS_SUMMARY':
        lines.push('Metric,Value');
        lines.push(`Total Discounts,${summary.totalDiscounts ?? 0}`);
        lines.push(`Grand Total,${summary.grandTotal ?? '0'}`);
        if (summary.typeBreakdown)
          for (const t of summary.typeBreakdown)
            lines.push(`Type ${t.type},${t.count} (${t.total})`);
        if (summary.actorBreakdown) {
          lines.push('');
          lines.push('Actor,Count,Total');
          for (const a of summary.actorBreakdown) lines.push(`${a.email},${a.count},${a.total}`);
        }
        break;
      case 'VOIDS_SUMMARY':
        lines.push('Metric,Value');
        lines.push(`Total Voids,${summary.totalVoids ?? 0}`);
        lines.push(`Grand Total,${summary.grandTotal ?? '0'}`);
        if (summary.actorBreakdown) {
          lines.push('');
          lines.push('Actor,Count,Total');
          for (const a of summary.actorBreakdown) lines.push(`${a.email},${a.count},${a.total}`);
        }
        break;
      case 'REFUNDS_SUMMARY':
        lines.push('Metric,Value');
        lines.push(`Total Refunds,${summary.totalRefunds ?? 0}`);
        lines.push(`Grand Total,${summary.grandTotal ?? '0'}`);
        if (summary.actorBreakdown) {
          lines.push('');
          lines.push('Actor,Count,Total');
          for (const a of summary.actorBreakdown) lines.push(`${a.email},${a.count},${a.total}`);
        }
        break;
      case 'CASH_VARIANCE':
        lines.push(
          'Till Code,Operator,Opening Float,Expected Cash,Counted Cash,Variance,Variance Status',
        );
        if (summary.tillBreakdown)
          for (const t of summary.tillBreakdown)
            lines.push(
              `${t.tillCode},${t.operatorEmail},${t.openingFloat},${t.expectedCash},${t.countedCash ?? ''},${t.variance ?? ''},${t.varianceStatus ?? ''}`,
            );
        lines.push(`Total Variance,,,,,${summary.totalVariance ?? '0'},`);
        break;
      case 'CASH_MOVEMENTS':
        lines.push('Type,Count,Total');
        if (summary.typeBreakdown)
          for (const t of summary.typeBreakdown) lines.push(`${t.type},${t.count},${t.total}`);
        break;
      case 'STOCK_VARIANCE':
        lines.push('Item,Unit,Positive Adjustments,Negative Adjustments,Net Change,Count');
        if (summary.varianceItems)
          for (const item of summary.varianceItems)
            lines.push(
              `${item.name},${item.unit},${item.positiveAdjustments},${item.negativeAdjustments},${item.netChange},${item.adjustmentCount}`,
            );
        break;
      case 'WASTAGE_SUMMARY':
        lines.push('Item,Unit,Wasted Qty,Estimated Cost,Adjustment Count');
        if (summary.wastageItems)
          for (const w of summary.wastageItems)
            lines.push(
              `${w.name},${w.unit},${w.totalWastedQty},${w.estimatedCost},${w.adjustmentCount}`,
            );
        lines.push(`Total Cost,,,${summary.totalEstimatedCost ?? '0'},`);
        break;
      case 'LOW_STOCK':
        lines.push('Item,Unit,Current Stock,Reorder Level,Reorder Qty');
        if (summary.lowStockItems)
          for (const i of summary.lowStockItems)
            lines.push(
              `${i.name},${i.unit},${i.currentStock},${i.reorderLevel ?? ''},${i.reorderQty ?? ''}`,
            );
        break;
      case 'RESERVATION_SUMMARY':
        lines.push('Metric,Value');
        lines.push(`Total Reservations,${summary.totalReservations ?? 0}`);
        lines.push(`Seated Count,${summary.seatedCount ?? 0}`);
        lines.push(`Conversion Rate,${summary.conversionRate ?? '0.00'}%`);
        lines.push(`Avg Party Size,${summary.avgPartySize ?? '0'}`);
        if (summary.byStatus)
          for (const [s, c] of Object.entries(summary.byStatus)) lines.push(`Status ${s},${c}`);
        break;
      case 'RESERVATION_DEPOSITS':
        lines.push('Status,Count,Total');
        if (summary.statusBreakdown)
          for (const s of summary.statusBreakdown) lines.push(`${s.status},${s.count},${s.total}`);
        lines.push(`Grand Total,,${summary.grandTotal ?? '0'}`);
        break;
      case 'RESERVATION_NO_SHOWS':
        lines.push('Metric,Value');
        lines.push(`No-Show Count,${summary.noShowCount ?? 0}`);
        lines.push(`Cancelled Count,${summary.cancelledCount ?? 0}`);
        lines.push(`Total Reservations,${summary.totalReservations ?? 0}`);
        lines.push(`No-Show Rate,${summary.noShowRate ?? '0.00'}%`);
        break;
      case 'EVENT_SUMMARY':
        lines.push('Metric,Value');
        lines.push(`Total Events,${summary.totalEvents ?? 0}`);
        lines.push(`Total Capacity,${summary.totalCapacity ?? 0}`);
        lines.push(`Total Sold,${summary.totalSold ?? 0}`);
        lines.push(`Total Checked In,${summary.totalCheckedIn ?? 0}`);
        lines.push(`Overall Utilization,${summary.overallUtilization ?? '0.00'}%`);
        if (summary.byStatus)
          for (const [s, c] of Object.entries(summary.byStatus)) lines.push(`Status ${s},${c}`);
        break;
      case 'EVENT_BOOKINGS':
        lines.push('Metric,Value');
        lines.push(`Total Bookings,${summary.totalBookings ?? 0}`);
        lines.push(`Total Revenue,${summary.totalRevenue ?? '0'}`);
        lines.push(`Total Quantity,${summary.totalQuantity ?? 0}`);
        if (summary.byStatus)
          for (const [s, c] of Object.entries(summary.byStatus)) lines.push(`Status ${s},${c}`);
        break;
      case 'EVENT_CHECKINS':
        lines.push('Metric,Value');
        lines.push(`Total Check-Ins,${summary.totalCheckins ?? 0}`);
        if (summary.byStatus)
          for (const [s, c] of Object.entries(summary.byStatus)) lines.push(`Status ${s},${c}`);
        break;
      case 'ANOMALY_SUMMARY':
        lines.push('Metric,Value');
        lines.push(`Total Anomalies,${summary.totalAnomalies ?? 0}`);
        if (summary.byStatus)
          for (const [s, c] of Object.entries(summary.byStatus)) lines.push(`Status: ${s},${c}`);
        if (summary.bySeverity)
          for (const [s, c] of Object.entries(summary.bySeverity))
            lines.push(`Severity: ${s},${c}`);
        if (summary.byType)
          for (const [t, c] of Object.entries(summary.byType)) lines.push(`Type: ${t},${c}`);
        break;
      case 'HIGH_RISK_ACTORS':
        lines.push('User ID,Total Anomalies,High Severity Count,Anomaly Types');
        if (summary.actors)
          for (const a of summary.actors)
            lines.push(
              `${a.userId},${a.totalAnomalies},${a.highSeverityCount},"${a.anomalyTypes.join(', ')}"`,
            );
        break;
      case 'STAFF_OPERATIONS':
        lines.push(
          'Email,Sales Count,Sales Total,Refund Count,Refund Total,Discount Count,Discount Total,Void Count,Void Total',
        );
        if (summary.staffBreakdown)
          for (const s of summary.staffBreakdown)
            lines.push(
              `${s.email},${s.salesCount},${s.salesTotal},${s.refundCount},${s.refundTotal},${s.discountCount},${s.discountTotal},${s.voidCount},${s.voidTotal}`,
            );
        break;
      default:
        lines.push('Key,Value');
        for (const [key, val] of Object.entries(summary))
          lines.push(`${key},${typeof val === 'object' ? JSON.stringify(val) : val}`);
    }
    return lines.join('\n');
  }

  // C-01: `generateTextPdf` was deleted. It rendered a plain-text document that was
  // written to a `.pdf` file and served as `application/pdf`. Nimbus has no PDF renderer;
  // adding one is a separate owner decision (OD-10).

  // ── Get Export Artifact ──

  async getExportArtifact(orgId: string, artifactId: string) {
    const artifact = await this.prisma.exportArtifact.findFirst({
      where: { id: artifactId, orgId },
    });
    if (!artifact) throw new NotFoundException('Export artifact not found');
    return artifact;
  }

  async getExportFilePath(
    orgId: string,
    artifactId: string,
  ): Promise<{ path: string; fileName: string; mimeType: string }> {
    const artifact = await this.prisma.exportArtifact.findFirst({
      where: { id: artifactId, orgId },
    });
    if (!artifact) throw new NotFoundException('Export artifact not found');
    if (artifact.status !== 'READY')
      throw new BadRequestException('Export is not ready for download');
    if (!fs.existsSync(artifact.storagePath))
      throw new NotFoundException('Export file not found on disk');
    return { path: artifact.storagePath, fileName: artifact.fileName, mimeType: artifact.mimeType };
  }
}
