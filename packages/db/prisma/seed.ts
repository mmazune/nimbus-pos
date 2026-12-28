import { applyRightsRulings } from './rights-rulings';
import { PrismaClient, RoleLevel, JobRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

const prisma = new PrismaClient();
const SALT_ROUNDS = 12;

// ── Baseline AppConfig rows ──
const APP_CONFIG_DEFAULTS: { key: string; value: string }[] = [
  { key: 'app.name', value: 'Nimbus POS' },
  { key: 'app.version', value: '0.9.0' },
  { key: 'app.milestone', value: 'M11' },
];

async function seedAppConfig(): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  for (const row of APP_CONFIG_DEFAULTS) {
    const existing = await prisma.appConfig.findUnique({ where: { key: row.key } });
    if (existing) {
      // Update value if changed
      if (existing.value !== row.value) {
        await prisma.appConfig.update({ where: { key: row.key }, data: { value: row.value } });
        console.log(`  🔄 AppConfig "${row.key}" updated to "${row.value}"`);
      } else {
        console.log(`  ⏭  AppConfig "${row.key}" already exists — skipped`);
      }
      skipped++;
    } else {
      await prisma.appConfig.create({ data: row });
      console.log(`  ✅ AppConfig "${row.key}" created`);
      created++;
    }
  }

  return { created, skipped };
}

// ── M2: Roles ──

const ROLES_DATA = [
  {
    name: 'Owner',
    level: RoleLevel.L5,
    jobRole: JobRole.OWNER,
    description: 'Full system access — platform owner',
  },
  {
    name: 'Manager',
    level: RoleLevel.L4,
    jobRole: JobRole.MANAGER,
    description: 'Branch management — day-to-day operations',
  },
  {
    name: 'Accountant',
    level: RoleLevel.L4,
    jobRole: JobRole.ACCOUNTANT,
    description: 'Financial access — reporting and accounting',
  },
  {
    name: 'Supervisor',
    level: RoleLevel.L3,
    jobRole: JobRole.SUPERVISOR,
    description: 'Floor supervisor — overrides and approvals',
  },
  {
    name: 'Cashier',
    level: RoleLevel.L2,
    jobRole: JobRole.CASHIER,
    description: 'POS operations — orders and payments',
  },
  {
    name: 'Chef',
    level: RoleLevel.L2,
    jobRole: JobRole.CHEF,
    description: 'Kitchen operations — KDS and prep',
  },
  {
    name: 'Waiter',
    level: RoleLevel.L1,
    jobRole: JobRole.WAITER,
    description: 'Floor service — order taking',
  },
  {
    name: 'Bartender',
    level: RoleLevel.L2,
    jobRole: JobRole.BARTENDER,
    description: 'Bar operations — drinks and service',
  },
  {
    name: 'Procurement',
    level: RoleLevel.L3,
    jobRole: JobRole.PROCUREMENT,
    description: 'Purchasing — suppliers and orders',
  },
  {
    name: 'Stock Manager',
    level: RoleLevel.L3,
    jobRole: JobRole.STOCK_MANAGER,
    description: 'Inventory management — counts and adjustments',
  },
  {
    name: 'Event Manager',
    level: RoleLevel.L3,
    jobRole: JobRole.EVENT_MANAGER,
    description: 'Events and bookings — reservations',
  },
];

async function seedRoles(): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  for (const role of ROLES_DATA) {
    const existing = await prisma.role.findUnique({ where: { name: role.name } });
    if (existing) {
      console.log(`  ⏭  Role "${role.name}" already exists — skipped`);
      skipped++;
    } else {
      await prisma.role.create({ data: role });
      console.log(`  ✅ Role "${role.name}" created`);
      created++;
    }
  }

  return { created, skipped };
}

// ── M2: Permissions ──

const PERMISSIONS_DATA = [
  { action: 'identity:user:read', description: 'Read user profiles' },
  { action: 'identity:user:write', description: 'Create/update users' },
  { action: 'identity:session:read', description: 'View sessions' },
  { action: 'identity:session:revoke', description: 'Revoke sessions' },
  { action: 'identity:access-matrix:read', description: 'View access matrix / permission test' },
  { action: 'identity:access-matrix:write', description: 'Modify access matrix' },
  // M3 tenancy permissions
  { action: 'tenancy:org:read', description: 'Read organizations' },
  { action: 'tenancy:org:write', description: 'Create/update organizations' },
  { action: 'tenancy:branch:read', description: 'Read branches' },
  { action: 'tenancy:branch:write', description: 'Create/update branches' },
  { action: 'tenancy:membership:manage', description: 'Create/manage memberships' },
  // M4 settings permissions
  { action: 'tenancy:settings:manage', description: 'Create/update org settings' },
  // M5 floor + table permissions
  { action: 'pos:floor:read', description: 'Read floor plans' },
  { action: 'pos:floor:write', description: 'Create/update floor plans' },
  { action: 'pos:table:read', description: 'Read tables' },
  { action: 'pos:table:write', description: 'Create/update tables' },
  // M6 menu + tax permissions
  { action: 'pos:menu:read', description: 'Read menu categories and items' },
  { action: 'pos:menu:write', description: 'Create/update menu categories and items' },
  { action: 'pos:menu:availability:write', description: 'Mark a menu item sold out or back on, or set a number left (T2 phase 1 / E2)' },
  { action: 'pos:tax:read', description: 'Read tax categories' },
  { action: 'pos:tax:write', description: 'Create/update tax categories' },
  // M8 recipe + cost permissions
  { action: 'pos:recipe:read', description: 'Read recipes and ingredient lists' },
  { action: 'pos:recipe:write', description: 'Create/update recipes' },
  { action: 'pos:cost:read', description: 'Read recipe cost breakdowns' },
  // M9 inventory + stock permissions
  { action: 'pos:inventory:read', description: 'Read inventory levels and stock batches' },
  { action: 'pos:inventory:write', description: 'Create/update stock batches' },
  { action: 'pos:inventory:adjust', description: 'Create stock adjustments' },
  // M10 POS order permissions
  { action: 'pos:orders:read', description: 'Read orders' },
  { action: 'pos:orders:write', description: 'Create/update orders and items' },
  { action: 'pos:orders:close', description: 'Close orders' },
  { action: 'pos:orders:void', description: 'Void orders' },
  // M11 KDS permissions
  { action: 'pos:kds:read', description: 'Read KDS queue and tickets' },
  { action: 'pos:kds:write', description: 'Mark ready / recall KDS tickets' },
  { action: 'pos:kds:sla:write', description: 'Update KDS SLA configuration' },
  // M12 discount permissions
  { action: 'pos:discount:request', description: 'Request a discount on an order' },
  { action: 'pos:discount:approve', description: 'Approve or reject pending discounts' },
  { action: 'pos:discount:read', description: 'Read discount records' },
  // M13 payment permissions
  { action: 'pos:payment:create', description: 'Create payment records on orders' },
  { action: 'pos:payment:close', description: 'Close orders with payment' },
  { action: 'pos:payment:intent', description: 'Create/cancel MOMO payment intents' },
  { action: 'pos:payment:read', description: 'Read payment and intent records' },
  // M13.1 payment permissions
  {
    action: 'pos:payment:manual-reference',
    description: 'Record manual reference payments (offline fallback)',
  },
  { action: 'pos:payment:cancel', description: 'Cancel pending MOMO payment intents' },
  { action: 'pos:payment:override', description: 'Override payment verification status' },
  // M14 refund + void permissions
  { action: 'pos:refund:create', description: 'Request a refund on a closed order' },
  { action: 'pos:refund:approve', description: 'Approve pending high-value refunds' },
  { action: 'pos:refund:read', description: 'Read refund records' },
  { action: 'pos:void:postclose', description: 'Void a recently-closed order (post-close void)' },
  // M15 shift + till + cash reconciliation permissions
  { action: 'pos:shift:open', description: 'Open a new shift' },
  { action: 'pos:shift:close', description: 'Close an active shift' },
  { action: 'pos:shift:read', description: 'Read shift records and summaries' },
  { action: 'pos:till:open', description: 'Open a till session' },
  { action: 'pos:till:reconcile', description: 'Reconcile and close a till session' },
  { action: 'pos:till:safe-drop', description: 'Perform a safe drop on an open till' },
  { action: 'pos:till:read', description: 'Read till sessions and summaries' },
  // M16 reservations + deposits + seating permissions
  { action: 'pos:reservation:create', description: 'Create a new reservation' },
  { action: 'pos:reservation:read', description: 'Read reservations and events' },
  { action: 'pos:reservation:confirm', description: 'Confirm a pending reservation' },
  { action: 'pos:reservation:seat', description: 'Seat a confirmed reservation' },
  { action: 'pos:reservation:cancel', description: 'Cancel a reservation' },
  { action: 'pos:reservation:no-show', description: 'Mark a reservation as no-show' },
  { action: 'pos:reservation:deposit:record', description: 'Record a deposit for a reservation' },
  { action: 'pos:reservation:deposit:read', description: 'Read deposits for a reservation' },
  { action: 'pos:reservation:update', description: 'Update reservation details' },
  { action: 'pos:reservation:table:assign', description: 'Assign a table to a reservation' },
  // ── M17: Events + Booking Portal + Ticketing ──
  { action: 'pos:event:create', description: 'Create a new event' },
  { action: 'pos:event:read', description: 'Read events and event details' },
  { action: 'pos:event:update', description: 'Update event details' },
  { action: 'pos:event:publish', description: 'Publish a draft event' },
  { action: 'pos:event:close', description: 'Close an open event' },
  { action: 'pos:event:booking:create', description: 'Create a booking for an event' },
  { action: 'pos:event:booking:read', description: 'Read event bookings' },
  { action: 'pos:event:booking:cancel', description: 'Cancel an event booking' },
  { action: 'pos:event:ticket:issue', description: 'Issue tickets for a booking' },
  { action: 'pos:event:ticket:read', description: 'Read event tickets' },
  { action: 'pos:event:checkin', description: 'Check in a ticket at an event' },
  { action: 'pos:event:portal:read', description: 'Access event portal data' },
  // ── M18: Anomaly Detection + Anti-Theft Signals ──
  { action: 'pos:analytics:anomalies:read', description: 'Read anomaly events and history' },
  { action: 'pos:analytics:anomaly-rules:create', description: 'Create anomaly detection rules' },
  { action: 'pos:analytics:anomaly-rules:update', description: 'Update anomaly detection rules' },
  {
    action: 'pos:analytics:anomalies:acknowledge',
    description: 'Acknowledge or resolve anomaly events',
  },
  {
    action: 'pos:analytics:risk-dashboard:read',
    description: 'View staff risk dashboard and snapshots',
  },
  {
    action: 'pos:analytics:anomalies:recalculate',
    description: 'Trigger anomaly recalculation for a branch',
  },
  { action: 'pos:analytics:thresholds:read', description: 'Read risk threshold configuration' },
  { action: 'pos:analytics:thresholds:update', description: 'Update risk threshold configuration' },
  // ── M19: Operational Dashboards + KPI Streams ──
  { action: 'pos:dash:owner:read', description: 'Read owner-level dashboard' },
  { action: 'pos:dash:manager:read', description: 'Read manager-level dashboard' },
  {
    action: 'pos:dash:today-summary:read',
    description: 'Read today summary + payment mix + open orders + low stock',
  },
  { action: 'pos:dash:stream:read', description: 'Subscribe to live metric SSE stream' },
  { action: 'pos:dash:kpi:refresh', description: 'Trigger a manual KPI snapshot refresh' },
  // ── M20: Reporting v1 + Exports ──
  { action: 'pos:reports:shift-end:generate', description: 'Generate shift-end report' },
  { action: 'pos:reports:daily-sales:generate', description: 'Generate daily sales report' },
  { action: 'pos:reports:payment-mix:generate', description: 'Generate payment mix report' },
  { action: 'pos:reports:top-items:generate', description: 'Generate top items report' },
  { action: 'pos:reports:stock-variance:generate', description: 'Generate stock variance report' },
  {
    action: 'pos:reports:anomaly-summary:generate',
    description: 'Generate anomaly summary report',
  },
  {
    action: 'pos:reports:reservation-summary:generate',
    description: 'Generate reservation summary report',
  },
  { action: 'pos:reports:event-summary:generate', description: 'Generate event summary report' },
  { action: 'pos:reports:exports:read', description: 'Create export artifacts from reports' },
  { action: 'pos:reports:exports:download', description: 'Download export artifacts' },
  { action: 'pos:reports:history:read', description: 'List and view report run history' },
  // ── M20.1: Reporting Depth Expansion ──
  {
    action: 'pos:reports:sales-by-category:generate',
    description: 'Generate sales by category / PMIX report',
  },
  {
    action: 'pos:reports:sales-by-hour:generate',
    description: 'Generate sales by hour / daypart report',
  },
  { action: 'pos:reports:discounts:generate', description: 'Generate discounts summary report' },
  { action: 'pos:reports:voids:generate', description: 'Generate voids summary report' },
  { action: 'pos:reports:refunds:generate', description: 'Generate refunds summary report' },
  { action: 'pos:reports:cash-variance:generate', description: 'Generate cash variance report' },
  { action: 'pos:reports:cash-movements:generate', description: 'Generate cash movements report' },
  { action: 'pos:reports:wastage:generate', description: 'Generate wastage / shrinkage report' },
  { action: 'pos:reports:low-stock:generate', description: 'Generate low stock / reorder report' },
  {
    action: 'pos:reports:reservations:generate',
    description: 'Generate reservations summary report (extended)',
  },
  {
    action: 'pos:reports:events:generate',
    description: 'Generate events summary report (extended)',
  },
  {
    action: 'pos:reports:staff-operations:generate',
    description: 'Generate staff / operator operations report',
  },
  {
    action: 'pos:reports:catalog:read',
    description: 'Read the report catalog (implemented / pending)',
  },
  // ── M21: Customer Feedback + NPS + QR Follow-up ──
  { action: 'pos:feedback:read', description: 'List and view customer feedback' },
  {
    action: 'pos:feedback:request:create',
    description: 'Create feedback requests (QR / SMS / email)',
  },
  { action: 'pos:feedback:tag', description: 'Add tags to feedback entries' },
  { action: 'pos:feedback:acknowledge', description: 'Acknowledge feedback entries' },
  { action: 'pos:feedback:resolve', description: 'Resolve feedback entries' },
  { action: 'pos:feedback:nps:read', description: 'View NPS summary and analytics' },
  { action: 'pos:feedback:request:cancel', description: 'Cancel pending feedback requests' },
  {
    action: 'pos:feedback:public:token:read',
    description: 'Public: look up feedback token (no auth)',
  },
  { action: 'pos:feedback:analytics:read', description: 'View feedback analytics and trends' },
  // ── M22: Documents + Uploads + Attachments ──
  { action: 'pos:documents:upload', description: 'Upload documents and files' },
  { action: 'pos:documents:read', description: 'List and view documents' },
  { action: 'pos:documents:download', description: 'Download document files' },
  { action: 'pos:documents:delete', description: 'Soft-delete documents' },
  { action: 'pos:documents:link', description: 'Link documents to business records' },
  { action: 'pos:documents:metadata:update', description: 'Update document metadata' },
  {
    action: 'pos:documents:storage-config:read',
    description: 'View storage provider configuration',
  },
  {
    action: 'pos:documents:storage-config:update',
    description: 'Update storage provider configuration',
  },

  // ── M23: Employees + Contracts + HR Core ──
  { action: 'pos:hr:employees:read', description: 'List and view employees' },
  { action: 'pos:hr:employees:create', description: 'Create employee records' },
  { action: 'pos:hr:employees:update', description: 'Update employee records' },
  { action: 'pos:hr:contracts:read', description: 'List and view employment contracts' },
  { action: 'pos:hr:contracts:create', description: 'Create employment contracts' },
  { action: 'pos:hr:positions:read', description: 'List and view positions' },
  { action: 'pos:hr:positions:create', description: 'Create positions' },
  { action: 'pos:hr:compensation:read', description: 'List and view compensation profiles' },
  { action: 'pos:hr:compensation:create', description: 'Create compensation profiles' },

  // ── M24: Attendance + Leave + Shift Swaps ──
  { action: 'pos:hr:attendance:clock', description: 'Clock in/out attendance' },
  { action: 'pos:hr:attendance:read', description: 'List and view attendance records' },
  { action: 'pos:hr:leave:create', description: 'Create leave requests' },
  { action: 'pos:hr:leave:read', description: 'List and view leave requests' },
  { action: 'pos:hr:leave:review', description: 'Approve or reject leave requests' },
  { action: 'pos:hr:shift-swaps:create', description: 'Create shift swap requests' },
  { action: 'pos:hr:shift-swaps:read', description: 'List and view shift swap requests' },
  { action: 'pos:hr:shift-swaps:approve', description: 'Approve or reject shift swap requests' },
  { action: 'pos:hr:attendance-policy:read', description: 'List and view attendance policies' },
  { action: 'pos:hr:attendance-policy:create', description: 'Create attendance policies' },
  { action: 'pos:hr:attendance-policy:update', description: 'Update attendance policies' },

  // ── M25: Scheduling + Templates + Duty Roster ──
  { action: 'pos:workforce:templates:read', description: 'List and view shift templates' },
  { action: 'pos:workforce:templates:create', description: 'Create shift templates' },
  { action: 'pos:workforce:schedules:read', description: 'List and view schedules and roster' },
  { action: 'pos:workforce:schedules:create', description: 'Create schedules with assignments' },
  { action: 'pos:workforce:schedules:publish', description: 'Publish or archive schedules' },
  {
    action: 'pos:workforce:coverage-rules:read',
    description: 'List and view coverage rules and gaps',
  },
  { action: 'pos:workforce:coverage-rules:create', description: 'Create coverage rules' },

  // ── M26: Payroll Engine + Pay Runs + Payslips ──
  { action: 'pos:payroll:components:read', description: 'List and view pay components' },
  { action: 'pos:payroll:components:create', description: 'Create pay components' },
  { action: 'pos:payroll:adjustments:read', description: 'List and view payroll adjustments' },
  { action: 'pos:payroll:adjustments:create', description: 'Create payroll adjustments' },
  { action: 'pos:payroll:runs:read', description: 'List and view pay runs' },
  { action: 'pos:payroll:runs:build', description: 'Build a new pay run' },
  { action: 'pos:payroll:runs:approve', description: 'Approve a pay run' },
  { action: 'pos:payroll:runs:pay', description: 'Mark a pay run as paid' },
  { action: 'pos:payroll:slips:read', description: 'List and view pay slips' },
  // T6 — answer a request for approval (refund, till over/short), by PIN on the asking device or from Approvals
  { action: 'pos:approvals:answer', description: 'Answer a request for approval at supervisor level — POST /api/approval-requests/:id/decide (and by PIN on the asking device)' },
  { action: 'pos:approvals:answer-manager', description: 'Answer a request for approval at manager level (a refund on an earlier business day; a climbed request)' },
  // T6 — stock that moves (03-stock-stores-availability.md section 11)
  { action: 'pos:stock:read', description: 'See stock levels and the movement ledger — GET /api/stock/levels, /api/stock/movements (cost shown only with pos:cost:read)' },
  { action: 'pos:stock:take-out', description: 'Take out of stock with a fixed reason, or record we found more — POST /api/stock/take-out, /api/stock/found (a supervisor PIN above the venue value limit)' },
  { action: 'pos:stock:remake', description: 'Remake a sent dish: its ingredients leave stock again — POST /api/pos/orders/:orderId/lines/:itemId/remake' },
  { action: 'pos:cost:write', description: 'Set the cost of a stock item — PUT /api/stock/items/:id/cost' },
  // T6 phase 5 — stores (03-stock-stores-availability.md section 11)
  { action: 'pos:store:setup', description: 'Set up the chain of stores and which station takes from which — POST /api/stores, PUT /api/stores/stations/:station' },
  { action: 'pos:store:levels:write', description: 'Set an item\'s minimum and fill-to in a store — PUT /api/stores/:storeId/levels/:itemId' },
  { action: 'pos:store:request', description: 'Ask the feeding store and receive with your PIN — POST /api/store-requests, /:id/receive, /:id/not-arrived' },
  { action: 'pos:store:issue', description: 'Issue or decline a store request — POST /api/store-requests/:id/issue, /:id/decline' },
  { action: 'pos:stock:count', description: 'Open, save and close a stock count — /api/stock-counts' },
  { action: 'pos:purchasing:read', description: 'See what to buy — GET /api/to-buy' },
  { action: 'pos:purchasing:write', description: 'Turn To buy lines into a purchase order — POST /api/purchase-orders' },
  { action: 'pos:delivery:receive', description: 'Receive a delivery (with or without an order); moves the average cost — POST /api/deliveries' },
  // M27: Staff Insights + Awards + Promotion Suggestions
  { action: 'pos:staff:insights:read', description: 'View staff insight snapshots' },
  { action: 'pos:staff:awards:create', description: 'Create staff awards' },
  { action: 'pos:staff:awards:read', description: 'View staff awards' },
  { action: 'pos:staff:promotions:generate', description: 'Generate promotion suggestions' },
  { action: 'pos:staff:promotions:decide', description: 'Accept or reject promotion suggestions' },
  { action: 'pos:staff:weights:read', description: 'View staff insight scoring weights' },
  { action: 'pos:staff:weights:update', description: 'Update staff insight scoring weights' },
  // ── M28: Accounting Foundation (COA + Cost Centers + Fiscal Periods) ──
  { action: 'pos:accounting:accounts:read', description: 'List and view chart of accounts' },
  { action: 'pos:accounting:accounts:create', description: 'Create new accounts in COA' },
  { action: 'pos:accounting:cost-centers:read', description: 'List and view cost centers' },
  { action: 'pos:accounting:cost-centers:create', description: 'Create cost centers' },
  { action: 'pos:accounting:periods:read', description: 'List and view fiscal periods' },
  { action: 'pos:accounting:periods:create', description: 'Create fiscal periods' },
  { action: 'pos:accounting:periods:open', description: 'Open a draft fiscal period' },
  { action: 'pos:accounting:posting-source-maps:read', description: 'List posting source maps' },
  { action: 'pos:accounting:posting-source-maps:update', description: 'Update posting source maps' },
  { action: 'pos:accounting:tax-config:read', description: 'View tax ledger configuration' },
  { action: 'pos:accounting:tax-config:update', description: 'Update tax ledger configuration' },
  // M29: General Ledger + Journal Entries + Posting Engine
  { action: 'pos:accounting:journals:read', description: 'List and view journal entries' },
  { action: 'pos:accounting:journals:create', description: 'Create manual journal entries' },
  { action: 'pos:accounting:journals:reverse', description: 'Reverse posted journal entries' },
  { action: 'pos:accounting:posting:replay', description: 'Replay posting from source documents' },
  { action: 'pos:accounting:posting-runs:read', description: 'List posting runs' },
  { action: 'pos:accounting:posting-errors:read', description: 'List and view posting errors' },
  // Backend gap batch 4 — B5.4-D1: posting-error resolution (2026-08-21). Gates BOTH
  // PATCH /api/accounting/posting-errors/:id/resolve and .../dismiss, mirroring the
  // pos:discount:approve pattern of one permission gating a paired accept/reject action.
  { action: 'pos:accounting:posting-errors:resolve', description: 'Resolve or dismiss an open posting error — PATCH /api/accounting/posting-errors/:id/{resolve,dismiss}' },
  // ── M40: Alerts + Digests + Real-Time Owner Views ──
  { action: 'alerts:read', description: 'List alert rules, channels, and recent deliveries' },
  { action: 'alerts:rule:write', description: 'Create or update alert rules (and enable/disable)' },
  { action: 'alerts:channel:read', description: 'List alert channels (EMAIL / SMS / SLACK)' },
  { action: 'alerts:channel:write', description: 'Create or update alert channels' },
  { action: 'alerts:test', description: 'Dispatch a manual test alert through configured channels' },
  { action: 'alerts:delivery:read', description: 'List alert delivery attempts and outcomes' },
  { action: 'alerts:delivery:retry', description: 'Manually retry a failed alert delivery' },
  { action: 'alerts:digest:read', description: 'List scheduled digests and their last run status' },
  { action: 'alerts:digest:write', description: 'Create, update, or run scheduled digests' },
  { action: 'owner:live:read', description: 'Read the real-time owner live operational feed' },
  // M41 — Reliability Layer
  { action: 'sync:jobs:read', description: 'List and inspect offline sync jobs' },
  { action: 'sync:jobs:write', description: 'Submit offline sync replay batches' },
  { action: 'sync:jobs:retry', description: 'Manually retry a failed offline sync job' },
  { action: 'sync:conflicts:read', description: 'List sync replay conflicts' },
  { action: 'sync:conflicts:resolve', description: 'Resolve or dismiss sync replay conflicts' },
  { action: 'idempotency:inspect', description: 'Inspect idempotency key records (debug)' },
  // M42 — Feature Flags + Maintenance Windows + Training Mode
  { action: 'flags:read', description: 'List and inspect feature flags' },
  { action: 'flags:write', description: 'Create, update, enable/disable feature flags' },
  { action: 'flags:audit:read', description: 'Read the control-plane audit trail' },
  { action: 'maintenance:read', description: 'List and inspect maintenance windows' },
  { action: 'maintenance:write', description: 'Create, update, activate or cancel maintenance windows' },
  { action: 'training:session:start', description: 'Start a training (sandbox) session' },
  { action: 'training:session:read', description: 'List and inspect training sessions' },
  { action: 'training:session:end', description: 'End or cancel a training (sandbox) session' },
  // B6 — C-22 closure (partial): 'onboarding:read'/'onboarding:write' were referenced
  // by client-onboarding.controller.ts since BG1 but never seeded as Permission rows,
  // so /onboarding/status and /onboarding/organization|branches|business-profile|
  // settings|invitations(create) 403'd for every role including Owner (finding C-31,
  // itself the concrete manifestation of C-22's "onboarding:* (2)" bucket — see
  // docs/manager-settings-docs/MANAGER_SETTINGS_API_MATRIX.md §3/§5). Seeded here,
  // to Owner and Manager only (where 'onboarding:invitation:write' below already
  // sits), because B6 needs a working invitation-CREATE path for its Staff UI.
  { action: 'onboarding:read', description: 'Read client-onboarding wizard progress/status' },
  { action: 'onboarding:write', description: 'Create org/branch during onboarding; update business profile/settings; create invitations' },
  // BG1 — Invitation Acceptance + Password Lifecycle + Frontline Staff Onboarding
  { action: 'onboarding:invitation:write', description: 'Resend or revoke org invitations' },
  { action: 'hr:frontline-staff:create', description: 'One-call frontline staff onboarding (User+Membership+Employee+QuickPIN)' },
  // BG1.1 — Frontline Quick PIN Admin (manager-facing)
  { action: 'auth:quick-pin:read', description: 'Read Quick PIN status for a frontline staff member (no PIN value returned)' },
  { action: 'auth:quick-pin:write', description: 'Reset / regenerate / enable / disable Quick PIN for a frontline staff member' },
  // B6.7 — Manager-facing credential (password) reset (docs/manager-settings-docs/CREDENTIAL_RESET.md)
  { action: 'auth:credential-reset:read', description: 'Read whether a credential-reset token is currently pending for a staff member (never the token value)' },
  { action: 'auth:credential-reset:write', description: 'Trigger a one-time credential-reset token for a password-login staff member; the token is never returned to the caller' },
  // BG2 — Unified Approvals Inbox + Global Audit Timeline
  { action: 'approvals:read', description: 'Read the unified cross-domain approvals inbox' },
  { action: 'approvals:decide', description: 'Approve or reject items in the unified approvals inbox (delegates to underlying domain service)' },
  { action: 'audit:read', description: 'Read the global audit timeline (cross-domain audit log read API)' },
  // BG4.A — Receipts surface (closed-Order receipt view + reprint + send + history)
  { action: 'pos:receipt:read', description: 'Read a normalized receipt for a closed/voided order plus its print/send history' },
  { action: 'pos:receipt:reprint', description: 'Reprint a receipt; records a RECEIPT_REPRINTED audit row' },
  { action: 'pos:receipt:send', description: 'Send a receipt via supported delivery channels (records PENDING delivery; no live adapter yet)' },
  // BG4.B — POS Order Handoff (split-bill / split-items / merge / transfer-table / transfer-server / move-items)
  { action: 'pos:order:split', description: 'Split an open POS order — covers POST /api/pos/orders/:id/split-bill (non-physical bill split) and POST /api/pos/orders/:id/split-items (physical split into a child order)' },
  { action: 'pos:order:merge', description: 'Merge two open POS orders — POST /api/pos/orders/merge. Source becomes VOIDED with mergedIntoOrderId pointing at the target' },
  { action: 'pos:order:transfer', description: 'Transfer an open POS order to another table or server — POST /api/pos/orders/:id/transfer-table or /transfer-server' },
  { action: 'pos:order:move-items', description: 'Move selected items between two open POS orders — POST /api/pos/orders/:id/move-items' },
  { action: 'pos:order:item:void', description: 'Void one sent line of an open POS order — POST /api/orders/:orderId/items/:itemId/void (E1)' },
  // BG5 — Device / Printer / Terminal Registry
  { action: 'devices:read', description: 'Read device registry (list / detail / history) and printer route configuration' },
  { action: 'devices:write', description: 'Activate (register) a new operational device — POST /api/devices/activate or /api/devices/kds/register' },
  { action: 'devices:status:write', description: 'Change a device status (ACTIVE / INACTIVE / DISABLED / RETIRED) — PATCH /api/devices/:id/status' },
  { action: 'devices:routes:write', description: 'Upsert / disable a printer route — POST /api/devices/printers/routes' },
  { action: 'devices:terminals:write', description: 'Pair / unpair a payment-terminal stub — POST /api/devices/terminals/pair, PATCH /api/devices/terminals/:id/unpair' },
  // BG6 — Unified export / download facade
  { action: 'exports:read', description: 'List/read export artefacts via the unified facade — GET /api/exports, GET /api/exports/:id' },
  { action: 'exports:write', description: 'Request a new export via the unified facade — POST /api/exports (delegates to underlying domain generator)' },
  { action: 'exports:download', description: 'Download an export artefact via the unified facade — GET /api/exports/:id/download' },
  // BG7 — HMS Integration façade (read-only, API-key authenticated). The
  // permission is implicitly granted by the API key itself; no human role
  // needs to hold it. Listed here so the permission catalog stays complete.
  { action: 'hms:read:*', description: 'Read everything via the HMS integration façade — /api/hms/* — granted automatically to any active API key' },

  // ── Track C · C-21 — permissions cutover (2026-08-20) ──
  //
  // These 36 strings were referenced by real `@Permissions(...)` guards on 56 registered
  // routes but had ZERO rows in this catalog, so the PermissionGuard could never match
  // them: every one of those routes returned 403 for EVERY role, including Owner.
  // Verified live before the cutover on an isolated stack — e.g.
  // `POST /api/accounting/ap/suppliers` as Owner → 403 "Insufficient permissions".
  //
  // ⚠️ The Track C entry (and the backend-gap-batch-1 report that raised it) counted
  // 23 strings across AP / AR / finance and asserted "pos:accounting:* is seeded, so
  // accounting, ledger and bank-rec are fine". That was a PREFIX check, not a string
  // check: bank-rec references 11 `pos:accounting:*` strings that share the prefix with
  // the 18 seeded ones but are themselves absent. Budget likewise references two strings
  // outside the `finance:` prefix. The real gap is 36, not 23 — see
  // ai/PERMISSIONS_CUTOVER_COMPLETION_REPORT.md §PART 1.
  //
  // No schema change: permissions and role_permissions are seed DATA.

  // C-21 · Accounts Payable (19 routes) — /api/accounting/ap/*
  { action: 'accounting:ap:bill:read', description: 'Read AP suppliers, vendor bills, AP payments and the AP aging report — GET /api/accounting/ap/{suppliers,suppliers/:id,bills,bills/:id,payments,aging}' },
  { action: 'accounting:ap:bill:write', description: 'Create AP suppliers and vendor bills — POST /api/accounting/ap/{suppliers,bills}' },
  { action: 'accounting:ap:bill:approve', description: 'Approve a vendor bill for payment — POST /api/accounting/ap/bills/:id/approve' },
  { action: 'accounting:ap:payment:write', description: 'Record a payment against a vendor bill — POST /api/accounting/ap/payments' },
  { action: 'accounting:ap:credit-note:read', description: 'Read AP (supplier) credit notes — GET /api/accounting/ap/credit-notes' },
  { action: 'accounting:ap:credit-note:write', description: 'Raise an AP (supplier) credit note — POST /api/accounting/ap/credit-notes' },
  { action: 'accounting:ap:recurring:read', description: 'Read recurring vendor-bill profiles — GET /api/accounting/ap/recurring-profiles' },
  { action: 'accounting:ap:recurring:write', description: 'Create/update a recurring vendor-bill profile and generate a bill from it — POST/PATCH /api/accounting/ap/recurring-profiles*' },
  { action: 'accounting:ap:reminder:read', description: 'Read AP payment reminders — GET /api/accounting/ap/reminders' },
  { action: 'accounting:ap:reminder:write', description: 'Generate or dismiss AP payment reminders — POST /api/accounting/ap/reminders/generate, POST /api/accounting/ap/reminders/:id/dismiss' },

  // C-21 · Accounts Receivable (10 routes) — /api/accounting/ar/*
  { action: 'accounting:ar:account:read', description: 'Read AR customer accounts — GET /api/accounting/ar/accounts, /api/accounting/ar/accounts/:id' },
  { action: 'accounting:ar:account:write', description: 'Create an AR customer account — POST /api/accounting/ar/accounts' },
  { action: 'accounting:ar:invoice:read', description: 'Read AR invoices — GET /api/accounting/ar/invoices, /api/accounting/ar/invoices/:id' },
  { action: 'accounting:ar:invoice:write', description: 'Raise an AR invoice — POST /api/accounting/ar/invoices' },
  { action: 'accounting:ar:receipt:write', description: 'Record a customer receipt against an AR invoice — POST /api/accounting/ar/receipts' },
  { action: 'accounting:ar:credit-note:read', description: 'Read AR (customer) credit notes — GET /api/accounting/ar/credit-notes' },
  { action: 'accounting:ar:credit-note:write', description: 'Raise an AR (customer) credit note — POST /api/accounting/ar/credit-notes' },
  { action: 'accounting:ar:aging:read', description: 'Read the AR aging report — GET /api/accounting/ar/aging' },

  // C-21 · Bank reconciliation + period close (15 routes) — /api/accounting/{bank-*,reconciliation,periods,period-close-runs}
  // These share the `pos:accounting:` prefix with the 18 rows seeded for M28/M29, which is
  // exactly why the gap was missed. They are distinct strings and were never seeded.
  { action: 'pos:accounting:bank-accounts:read', description: 'Read registered bank accounts — GET /api/accounting/bank-accounts' },
  { action: 'pos:accounting:bank-accounts:create', description: 'Register a bank account — POST /api/accounting/bank-accounts' },
  { action: 'pos:accounting:bank-statements:read', description: 'Read imported bank statements and their lines — GET /api/accounting/bank-statements, /api/accounting/bank-statements/:id' },
  { action: 'pos:accounting:bank-statements:import', description: 'Import a bank statement — POST /api/accounting/bank-statements/import' },
  { action: 'pos:accounting:bank-entry:create', description: 'Record a manual bank entry — POST /api/accounting/manual-bank-entries' },
  { action: 'pos:accounting:reconciliation:read', description: 'Read bank reconciliations — GET /api/accounting/reconciliation, /api/accounting/reconciliation/:id' },
  { action: 'pos:accounting:reconciliation:create', description: 'Open a bank reconciliation and complete it — POST /api/accounting/reconciliation, POST /api/accounting/reconciliation/:id/complete' },
  { action: 'pos:accounting:reconciliation:match', description: 'Match or skip a bank statement line inside a reconciliation — PATCH /api/accounting/reconciliation/:id/{match,skip}' },
  { action: 'pos:accounting:period-close-runs:read', description: 'Read period-close runs — GET /api/accounting/period-close-runs' },
  { action: 'pos:accounting:periods:close', description: 'Close a fiscal period — PATCH /api/accounting/periods/:id/close' },
  { action: 'pos:accounting:periods:lock', description: 'Lock a closed fiscal period against further posting — PATCH /api/accounting/periods/:id/lock' },

  // C-21 · Budgets / forecasting / demand calendar (12 routes) — /api/finance/*
  { action: 'finance:budget:read', description: 'Read budgets and budget-vs-actual lines — GET /api/finance/budgets, /api/finance/budgets/:id' },
  { action: 'finance:budget:write', description: 'Create a budget — POST /api/finance/budgets' },
  { action: 'finance:budget:update-actuals', description: 'Recompute a budget\'s actuals from posted data — POST /api/finance/budgets/:id/update-actuals' },
  { action: 'finance:demand-calendar:read', description: 'Read demand-calendar entries — GET /api/finance/demand-calendar, /api/finance/demand-calendar/:id' },
  { action: 'finance:demand-calendar:write', description: 'Create/update/delete a demand-calendar entry — POST/PATCH/DELETE /api/finance/demand-calendar*' },
  { action: 'franchise:forecast:read', description: 'Read the finance forecast — GET /api/finance/forecast. Named for the franchise family but referenced ONLY by the budget controller' },
  // ⚠️ `procurement:advisory:read` gates BOTH `GET /api/finance/procurement-suggestions`
  // AND the mutation `PATCH /api/finance/procurement-suggestions/:id/review`. A single
  // string spanning a read and a write meant it was NOT granted to Manager under the
  // original C-21 read-only policy (finding PC-02). PERMS-2 (2026-08-21) resolves PC-02
  // under the owner's full-access decision: Manager now holds this string deliberately,
  // including the review write it carries — splitting the string remains a backend
  // change nobody has requested.
  { action: 'procurement:advisory:read', description: 'Read procurement suggestions AND review (accept/reject) them — GET /api/finance/procurement-suggestions, PATCH /api/finance/procurement-suggestions/:id/review. NOTE: one string gates both a read and a write (finding PC-02)' },

  // K4 part 5 · the 27 guard keys that had no row (docs/direction/10-people-and-access.md §6).
  // Their holders are set exactly by RIGHTS_RULINGS (rights-rulings.ts); the eight ops:* keys
  // still get no row: they are Nimbus's operator portal, not a venue role's right.
  { action: 'billing:pesapal:checkout', description: "Pay the venue's own Nimbus subscription — POST /api/billing/pesapal/checkout-session, /reconcile-status" },
  { action: 'billing:read', description: "Read the venue's own Nimbus subscription and plans — GET /api/billing, /api/billing/plans, /api/dev/admins" },
  { action: 'billing:subscription:write', description: "Change the venue's own Nimbus subscription — PATCH /api/billing/subscription" },
  { action: 'dev:api-key:read', description: 'Read the API keys outside systems use — GET /api/dev/api-keys' },
  { action: 'dev:api-key:write', description: 'Make or revoke an API key — POST /api/dev/api-keys, /api/dev/api-keys/:id/revoke' },
  { action: 'dev:usage:read', description: 'Read API usage — GET /api/dev/usage' },
  { action: 'dev:webhook:read', description: 'Read webhooks — GET /api/dev/webhooks' },
  { action: 'dev:webhook:write', description: 'Make or change a webhook — POST /api/dev/webhooks, PATCH /api/dev/webhooks/:id' },
  { action: 'franchise:analytics:read', description: 'Consolidated finance across branches — GET /api/franchise/consolidated-finance, /financial-comparison, /drilldown' },
  { action: 'franchise:budget:read', description: 'Budgets across branches — GET /api/franchise/budgets' },
  { action: 'franchise:consolidation:generate', description: 'Make consolidated finance — POST /api/franchise/consolidated-finance/generate' },
  { action: 'franchise:digest:read', description: 'Read multi-branch digests — GET /api/franchise/digests' },
  { action: 'franchise:digest:write', description: 'Make or change a multi-branch digest — POST/PATCH /api/franchise/digests' },
  { action: 'franchise:overview:read', description: 'Multi-branch overview — GET /api/franchise/overview, /procurement-pressure' },
  { action: 'franchise:ranking:generate-deep', description: 'Make deep branch rankings — POST /api/franchise/rankings/generate-deep' },
  { action: 'franchise:ranking:read', description: 'Branch rankings — GET /api/franchise/rankings, POST /api/franchise/rankings/generate' },
  { action: 'franchise:scorecard:read', description: 'Branch scorecards — GET /api/franchise/scorecards, POST /api/franchise/scorecards/generate' },
  { action: 'franchise:transfer:approve', description: 'Decide a transfer between branches — PATCH /api/franchise/transfers/:id/status' },
  { action: 'franchise:transfer:read', description: 'Read transfers between branches — GET /api/franchise/transfers, /:id' },
  { action: 'franchise:transfer:write', description: 'Ask for a transfer between branches — POST /api/franchise/transfers' },
  { action: 'franchise:waste-benchmark:read', description: 'Waste benchmarks across branches — GET /api/franchise/waste-benchmarks, POST /generate' },
  { action: 'merchant:events:write', description: 'Public events of the venue — POST/PATCH /api/merchant/events*' },
  { action: 'merchant:payment:read', description: 'Which payment provider the venue is connected to — GET /api/merchant/payments/status' },
  { action: 'merchant:payment:write', description: "Connect or change the venue's payment provider — /api/merchant/payments/connect, /config, /pesapal/*" },
  { action: 'merchant:public-profile:write', description: "The venue's public page and booking settings — PATCH /api/merchant/public-profile*, /booking-settings" },
  { action: 'support:session:read', description: 'Read Nimbus support sessions on the venue data — GET /api/support/sessions' },
  { action: 'support:session:write', description: 'Open or close a Nimbus support session on the venue data — POST /api/support/sessions, PATCH /:id/close' },
];

async function seedPermissions(): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  for (const perm of PERMISSIONS_DATA) {
    const existing = await prisma.permission.findUnique({ where: { action: perm.action } });
    if (existing) {
      console.log(`  ⏭  Permission "${perm.action}" already exists — skipped`);
      skipped++;
    } else {
      await prisma.permission.create({ data: perm });
      console.log(`  ✅ Permission "${perm.action}" created`);
      created++;
    }
  }

  return { created, skipped };
}

// ── Track C · C-21 — accounting/finance grant lists (2026-08-20) ──
//
// Resolution of open owner decision OD-9 ("how much accounting WRITE does Manager get?").
// OD-9's recommendation is "read-first … ship the operationally-necessary writes only
// where B0 proves the permission is held". That condition could not be satisfied as
// written: B0 can only observe what this file grants, so "does Manager hold it?" is
// decided here, not discovered by B0. Applying the owner's stated default at the time:
//
//   Owner       → FULL (all 36 strings)
//   Accountant  → FULL (all 36 strings) — accounting is its primary domain
//   Manager     → READ-ONLY (15 strings); every write deferred to a later, explicit grant
//   everyone else (Supervisor, Cashier, Waiter, Chef, Bartender, Procurement, …) → NONE
//
// ⚠️ SUPERSEDED 2026-08-21 by PERMS-2 (backend gap batch 4) — the owner has since
// decided the Manager role has full access to everything it is responsible for. This
// reverses the "Manager → READ-ONLY" line above: Manager now holds the full 36-string
// `C21_ACCOUNTING_FINANCE_ALL` set, matching Accountant, INCLUDING
// `procurement:advisory:read` (which also gates the review mutation — PC-02 is
// therefore resolved by this grant, not worked around). Owner/Accountant/everyone-else
// rows above are unchanged. See CLAUDE.md's C-27 correction note and
// ai/BACKEND_GAP_BATCH4_COMPLETION_REPORT.md. History kept, not deleted, per CLAUDE.md §19.

/** Every C-21 string, in route order. Owner and Accountant hold all of these. */
const C21_ACCOUNTING_FINANCE_ALL: string[] = [
  // Accounts Payable
  'accounting:ap:bill:read',
  'accounting:ap:bill:write',
  'accounting:ap:bill:approve',
  'accounting:ap:payment:write',
  'accounting:ap:credit-note:read',
  'accounting:ap:credit-note:write',
  'accounting:ap:recurring:read',
  'accounting:ap:recurring:write',
  'accounting:ap:reminder:read',
  'accounting:ap:reminder:write',
  // Accounts Receivable
  'accounting:ar:account:read',
  'accounting:ar:account:write',
  'accounting:ar:invoice:read',
  'accounting:ar:invoice:write',
  'accounting:ar:receipt:write',
  'accounting:ar:credit-note:read',
  'accounting:ar:credit-note:write',
  'accounting:ar:aging:read',
  // Bank reconciliation + period close
  'pos:accounting:bank-accounts:read',
  'pos:accounting:bank-accounts:create',
  'pos:accounting:bank-statements:read',
  'pos:accounting:bank-statements:import',
  'pos:accounting:bank-entry:create',
  'pos:accounting:reconciliation:read',
  'pos:accounting:reconciliation:create',
  'pos:accounting:reconciliation:match',
  'pos:accounting:period-close-runs:read',
  'pos:accounting:periods:close',
  'pos:accounting:periods:lock',
  // Budgets / demand calendar / forecast / procurement advisory
  'finance:budget:read',
  'finance:budget:write',
  'finance:budget:update-actuals',
  'finance:demand-calendar:read',
  'finance:demand-calendar:write',
  'franchise:forecast:read',
  'procurement:advisory:read',
];

/**
 * HISTORICAL — Manager's original C-21 slice (read-only, 15 strings), superseded
 * 2026-08-21 by PERMS-2. No longer referenced by `ROLE_PERM_MATRIX.Manager`, which now
 * spreads `C21_ACCOUNTING_FINANCE_ALL` in full. Retained for the historical record only
 * — do not reintroduce this as Manager's grant without a fresh, explicit owner decision
 * reversing PERMS-2.
 *
 * `procurement:advisory:read` was deliberately EXCLUDED here even though its name reads
 * like a read: the same string also gates the mutation
 * `PATCH /api/finance/procurement-suggestions/:id/review`, so granting it to Manager
 * would have silently handed Manager a write (finding PC-02). PERMS-2 resolves PC-02 by
 * granting the full string deliberately, not by working around it.
 */
const C21_ACCOUNTING_FINANCE_MANAGER_READ: string[] = [
  'accounting:ap:bill:read',
  'accounting:ap:credit-note:read',
  'accounting:ap:recurring:read',
  'accounting:ap:reminder:read',
  'accounting:ar:account:read',
  'accounting:ar:invoice:read',
  'accounting:ar:credit-note:read',
  'accounting:ar:aging:read',
  'pos:accounting:bank-accounts:read',
  'pos:accounting:bank-statements:read',
  'pos:accounting:reconciliation:read',
  'pos:accounting:period-close-runs:read',
  'finance:budget:read',
  'finance:demand-calendar:read',
  'franchise:forecast:read',
];

// ── M2: Role-Permission Mappings ──
// L5 (Owner) gets all permissions.
// L4 (Manager, Accountant) gets all except access-matrix:write.
// L3 (Supervisor, Procurement, Stock Manager, Event Manager) gets read permissions.
// L2 (Cashier, Chef, Bartender) gets user:read only.
// L1 (Waiter) gets user:read only.

const ROLE_PERM_MATRIX: Record<string, string[]> = {
  Owner: [
    // T2 phase 1 (E2): sold out, back on, a number left
    'pos:menu:availability:write',
    'identity:user:read',
    'identity:user:write',
    'identity:session:read',
    'identity:session:revoke',
    'identity:access-matrix:read',
    'identity:access-matrix:write',
    'tenancy:org:read',
    'tenancy:org:write',
    'tenancy:branch:read',
    'tenancy:branch:write',
    'tenancy:membership:manage',
    'tenancy:settings:manage',
    'pos:floor:read',
    'pos:floor:write',
    'pos:table:read',
    'pos:table:write',
    'pos:menu:read',
    'pos:menu:write',
    'pos:tax:read',
    'pos:tax:write',
    'pos:recipe:read',
    'pos:recipe:write',
    'pos:cost:read',
    'pos:inventory:read',
    'pos:inventory:write',
    'pos:inventory:adjust',
    'pos:orders:read',
    'pos:orders:write',
    'pos:orders:close',
    'pos:orders:void',
    'pos:kds:read',
    'pos:kds:write',
    'pos:kds:sla:write',
    'pos:discount:request',
    'pos:discount:approve',
    'pos:discount:read',
    'pos:payment:create',
    'pos:payment:close',
    'pos:payment:intent',
    'pos:payment:read',
    'pos:payment:manual-reference',
    'pos:payment:cancel',
    'pos:payment:override',
    'pos:refund:create',
    'pos:refund:approve',
    'pos:refund:read',
    'pos:void:postclose',
    'pos:shift:open',
    'pos:shift:close',
    'pos:shift:read',
    'pos:till:open',
    'pos:till:reconcile',
    'pos:till:safe-drop',
    'pos:till:read',
    'pos:reservation:create',
    'pos:reservation:read',
    'pos:reservation:confirm',
    'pos:reservation:seat',
    'pos:reservation:cancel',
    'pos:reservation:no-show',
    'pos:reservation:deposit:record',
    'pos:reservation:deposit:read',
    'pos:reservation:update',
    'pos:reservation:table:assign',
    'pos:event:create',
    'pos:event:read',
    'pos:event:update',
    'pos:event:publish',
    'pos:event:close',
    'pos:event:booking:create',
    'pos:event:booking:read',
    'pos:event:booking:cancel',
    'pos:event:ticket:issue',
    'pos:event:ticket:read',
    'pos:event:checkin',
    'pos:event:portal:read',
    // M18: Anomaly Detection + Anti-Theft
    'pos:analytics:anomalies:read',
    'pos:analytics:anomaly-rules:create',
    'pos:analytics:anomaly-rules:update',
    'pos:analytics:anomalies:acknowledge',
    'pos:analytics:risk-dashboard:read',
    'pos:analytics:anomalies:recalculate',
    'pos:analytics:thresholds:read',
    'pos:analytics:thresholds:update',
    // M19: Operational Dashboards + KPI Streams
    'pos:dash:owner:read',
    'pos:dash:manager:read',
    'pos:dash:today-summary:read',
    'pos:dash:stream:read',
    'pos:dash:kpi:refresh',
    // M20: Reporting v1 + Exports
    'pos:reports:shift-end:generate',
    'pos:reports:daily-sales:generate',
    'pos:reports:payment-mix:generate',
    'pos:reports:top-items:generate',
    'pos:reports:stock-variance:generate',
    'pos:reports:anomaly-summary:generate',
    'pos:reports:reservation-summary:generate',
    'pos:reports:event-summary:generate',
    'pos:reports:exports:read',
    'pos:reports:exports:download',
    'pos:reports:history:read',
    // M20.1: Reporting Depth Expansion
    'pos:reports:sales-by-category:generate',
    'pos:reports:sales-by-hour:generate',
    'pos:reports:discounts:generate',
    'pos:reports:voids:generate',
    'pos:reports:refunds:generate',
    'pos:reports:cash-variance:generate',
    'pos:reports:cash-movements:generate',
    'pos:reports:wastage:generate',
    'pos:reports:low-stock:generate',
    'pos:reports:reservations:generate',
    'pos:reports:events:generate',
    'pos:reports:staff-operations:generate',
    'pos:reports:catalog:read',
    // M21: Customer Feedback + NPS + QR Follow-up
    'pos:feedback:read',
    'pos:feedback:request:create',
    'pos:feedback:tag',
    'pos:feedback:acknowledge',
    'pos:feedback:resolve',
    'pos:feedback:nps:read',
    'pos:feedback:request:cancel',
    'pos:feedback:analytics:read',
    // M22: Documents + Uploads + Attachments
    'pos:documents:upload',
    'pos:documents:read',
    'pos:documents:download',
    'pos:documents:delete',
    'pos:documents:link',
    'pos:documents:metadata:update',
    'pos:documents:storage-config:read',
    'pos:documents:storage-config:update',
    // M23: Employees + Contracts + HR Core (Owner: full access)
    'pos:hr:employees:read',
    'pos:hr:employees:create',
    'pos:hr:employees:update',
    'pos:hr:contracts:read',
    'pos:hr:contracts:create',
    'pos:hr:positions:read',
    'pos:hr:positions:create',
    'pos:hr:compensation:read',
    'pos:hr:compensation:create',
    // M24: Attendance + Leave + Shift Swaps (Owner: full access)
    'pos:hr:attendance:clock',
    'pos:hr:attendance:read',
    'pos:hr:leave:create',
    'pos:hr:leave:read',
    'pos:hr:leave:review',
    'pos:hr:shift-swaps:create',
    'pos:hr:shift-swaps:read',
    'pos:hr:shift-swaps:approve',
    'pos:hr:attendance-policy:read',
    'pos:hr:attendance-policy:create',
    'pos:hr:attendance-policy:update',
    // M25: Scheduling + Templates + Duty Roster (Owner: full access)
    'pos:workforce:templates:read',
    'pos:workforce:templates:create',
    'pos:workforce:schedules:read',
    'pos:workforce:schedules:create',
    'pos:workforce:schedules:publish',
    'pos:workforce:coverage-rules:read',
    'pos:workforce:coverage-rules:create',
    // M26: Payroll Engine + Pay Runs + Payslips (Owner: full access)
    'pos:payroll:components:read',
    'pos:payroll:components:create',
    'pos:payroll:adjustments:read',
    'pos:payroll:adjustments:create',
    'pos:payroll:runs:read',
    'pos:payroll:runs:build',
    'pos:payroll:runs:approve',
    'pos:payroll:runs:pay',
    'pos:payroll:slips:read',
    // M27: Staff Insights + Awards + Promotion Suggestions (Owner: full access)
    'pos:staff:insights:read',
    'pos:staff:awards:create',
    'pos:staff:awards:read',
    'pos:staff:promotions:generate',
    'pos:staff:promotions:decide',
    'pos:staff:weights:read',
    'pos:staff:weights:update',
    // M28: Accounting Foundation (Owner: full access)
    'pos:accounting:accounts:read',
    'pos:accounting:accounts:create',
    'pos:accounting:cost-centers:read',
    'pos:accounting:cost-centers:create',
    'pos:accounting:periods:read',
    'pos:accounting:periods:create',
    'pos:accounting:periods:open',
    'pos:accounting:posting-source-maps:read',
    'pos:accounting:posting-source-maps:update',
    'pos:accounting:tax-config:read',
    'pos:accounting:tax-config:update',
    // M29: General Ledger (Owner: full access)
    'pos:accounting:journals:read',
    'pos:accounting:journals:create',
    'pos:accounting:journals:reverse',
    'pos:accounting:posting:replay',
    'pos:accounting:posting-runs:read',
    'pos:accounting:posting-errors:read',
    'pos:accounting:posting-errors:resolve',
    // M40: Alerts + Digests + Real-Time Owner Views (Owner: full)
    'alerts:read',
    'alerts:rule:write',
    'alerts:channel:read',
    'alerts:channel:write',
    'alerts:test',
    'alerts:delivery:read',
    'alerts:delivery:retry',
    'alerts:digest:read',
    'alerts:digest:write',
    'owner:live:read',
    // M41: Reliability Layer (Owner: full)
    'sync:jobs:read',
    'sync:jobs:write',
    'sync:jobs:retry',
    'sync:conflicts:read',
    'sync:conflicts:resolve',
    'idempotency:inspect',
    // M42: Feature Flags + Maintenance + Training (Owner: full)
    'flags:read',
    'flags:write',
    'flags:audit:read',
    'maintenance:read',
    'maintenance:write',
    'training:session:start',
    'training:session:read',
    'training:session:end',
    // BG1: Invitation lifecycle + Frontline staff onboard (Owner: full)
    // B6/C-22: onboarding:read/write closes the C-31 gap — Owner can now actually
    // run the onboarding wizard (org/branch/business-profile/settings/invite-create).
    'onboarding:read',
    'onboarding:write',
    'onboarding:invitation:write',
    'hr:frontline-staff:create',
    // BG1.1: Frontline Quick PIN admin (Owner: full)
    'auth:quick-pin:read',
    'auth:quick-pin:write',
    // B6.7: Manager-facing credential reset (Owner: full — docs/manager-settings-docs/CREDENTIAL_RESET.md)
    'auth:credential-reset:read',
    'auth:credential-reset:write',
    // BG2: Unified Approvals Inbox + Global Audit Timeline (Owner: full)
    'approvals:read',
    'approvals:decide',
    'audit:read',
    // BG4.A: Receipts surface (Owner: full)
    'pos:receipt:read',
    'pos:receipt:reprint',
    'pos:receipt:send',
    // BG4.B: POS Order Handoff (Owner: full)
    'pos:order:split',
    'pos:order:merge',
    'pos:order:transfer',
    'pos:order:item:void',
    'pos:order:move-items',
    // BG5: Device / Printer / Terminal Registry (Owner: full)
    'devices:read',
    'devices:write',
    'devices:status:write',
    'devices:routes:write',
    'devices:terminals:write',
    // BG6: Unified export/download facade (Owner: full)
    'exports:read',
    'exports:write',
    'exports:download',
    // C-21 permissions cutover (2026-08-20) — Owner: FULL on the whole
    // accounting/finance surface (AP, AR, bank-rec/period-close, budgets).
    // Owner is L5 and already holds every other accounting string; these 36
    // routes were unreachable for Owner too until this cutover.
    ...C21_ACCOUNTING_FINANCE_ALL,
  ],
  Manager: [
    // T2 phase 1 (E2): sold out, back on, a number left
    'pos:menu:availability:write',
    'identity:user:read',
    'identity:user:write',
    'identity:session:read',
    'identity:session:revoke',
    'identity:access-matrix:read',
    'tenancy:org:read',
    'tenancy:branch:read',
    'tenancy:branch:write',
    'tenancy:membership:manage',
    'tenancy:settings:manage',
    'pos:floor:read',
    'pos:floor:write',
    'pos:table:read',
    'pos:table:write',
    'pos:menu:read',
    'pos:menu:write',
    'pos:tax:read',
    'pos:tax:write',
    'pos:recipe:read',
    'pos:recipe:write',
    'pos:cost:read',
    'pos:inventory:read',
    'pos:inventory:write',
    'pos:inventory:adjust',
    'pos:orders:read',
    'pos:orders:write',
    'pos:orders:close',
    'pos:orders:void',
    'pos:kds:read',
    'pos:kds:write',
    'pos:kds:sla:write',
    'pos:discount:request',
    'pos:discount:approve',
    'pos:discount:read',
    'pos:payment:create',
    'pos:payment:close',
    'pos:payment:intent',
    'pos:payment:read',
    'pos:payment:manual-reference',
    'pos:payment:cancel',
    'pos:payment:override',
    'pos:refund:create',
    'pos:refund:approve',
    'pos:refund:read',
    'pos:void:postclose',
    'pos:shift:open',
    'pos:shift:close',
    'pos:shift:read',
    'pos:till:open',
    'pos:till:reconcile',
    'pos:till:safe-drop',
    'pos:till:read',
    'pos:reservation:create',
    'pos:reservation:read',
    'pos:reservation:confirm',
    'pos:reservation:seat',
    'pos:reservation:cancel',
    'pos:reservation:no-show',
    'pos:reservation:deposit:record',
    'pos:reservation:deposit:read',
    'pos:reservation:update',
    'pos:reservation:table:assign',
    'pos:event:create',
    'pos:event:read',
    'pos:event:update',
    'pos:event:publish',
    'pos:event:close',
    'pos:event:booking:create',
    'pos:event:booking:read',
    'pos:event:booking:cancel',
    'pos:event:ticket:issue',
    'pos:event:ticket:read',
    'pos:event:checkin',
    'pos:event:portal:read',
    // M18: Anomaly Detection + Anti-Theft
    'pos:analytics:anomalies:read',
    'pos:analytics:anomaly-rules:create',
    'pos:analytics:anomaly-rules:update',
    'pos:analytics:anomalies:acknowledge',
    'pos:analytics:risk-dashboard:read',
    'pos:analytics:anomalies:recalculate',
    'pos:analytics:thresholds:read',
    'pos:analytics:thresholds:update',
    // M19: Operational Dashboards + KPI Streams
    'pos:dash:manager:read',
    'pos:dash:today-summary:read',
    'pos:dash:stream:read',
    'pos:dash:kpi:refresh',
    // M20: Reporting v1 + Exports (Manager: all generate + read + download)
    'pos:reports:shift-end:generate',
    'pos:reports:daily-sales:generate',
    'pos:reports:payment-mix:generate',
    'pos:reports:top-items:generate',
    'pos:reports:stock-variance:generate',
    'pos:reports:anomaly-summary:generate',
    'pos:reports:reservation-summary:generate',
    'pos:reports:event-summary:generate',
    'pos:reports:exports:read',
    'pos:reports:exports:download',
    'pos:reports:history:read',
    // M20.1: Reporting Depth Expansion
    'pos:reports:sales-by-category:generate',
    'pos:reports:sales-by-hour:generate',
    'pos:reports:discounts:generate',
    'pos:reports:voids:generate',
    'pos:reports:refunds:generate',
    'pos:reports:cash-variance:generate',
    'pos:reports:cash-movements:generate',
    'pos:reports:wastage:generate',
    'pos:reports:low-stock:generate',
    'pos:reports:reservations:generate',
    'pos:reports:events:generate',
    'pos:reports:staff-operations:generate',
    'pos:reports:catalog:read',
    // M21: Customer Feedback + NPS + QR Follow-up
    'pos:feedback:read',
    'pos:feedback:request:create',
    'pos:feedback:tag',
    'pos:feedback:acknowledge',
    'pos:feedback:resolve',
    'pos:feedback:nps:read',
    'pos:feedback:request:cancel',
    'pos:feedback:analytics:read',
    // M22: Documents + Uploads + Attachments (Manager: full access except storage-config:update)
    'pos:documents:upload',
    'pos:documents:read',
    'pos:documents:download',
    'pos:documents:delete',
    'pos:documents:link',
    'pos:documents:metadata:update',
    'pos:documents:storage-config:read',
    // M23: Employees + Contracts + HR Core (Manager: no compensation of any kind)
    //
    // FU-1 (2026-08-20 permissions cutover): 'pos:hr:compensation:read' was REMOVED from
    // this list. It gated `GET /api/hr/compensation-profiles` and — since C-02 — the
    // `?view=full` opt-in on `GET /api/hr/employees(/:id)`, so a Manager token could
    // still pull salary, date of birth, address and emergency contacts on demand
    // (confirmed live as B3-F2). The owner's locked decision is that compensation is
    // excluded from the Manager MVP; this enforces it at the wire instead of relying on
    // the frontend never asking. Owner and Accountant keep the grant.
    //
    // Removing it from this list is not enough on its own — seedRolePermissions only
    // INSERTS. The row is deleted by revokeStaleRolePermissions() below.
    'pos:hr:employees:read',
    'pos:hr:employees:create',
    'pos:hr:employees:update',
    'pos:hr:contracts:read',
    'pos:hr:contracts:create',
    'pos:hr:positions:read',
    'pos:hr:positions:create',
    // M24: Attendance + Leave + Shift Swaps (Manager: full access except policy:create/update)
    'pos:hr:attendance:clock',
    'pos:hr:attendance:read',
    'pos:hr:leave:create',
    'pos:hr:leave:read',
    'pos:hr:leave:review',
    'pos:hr:shift-swaps:create',
    'pos:hr:shift-swaps:read',
    'pos:hr:shift-swaps:approve',
    'pos:hr:attendance-policy:read',
    // M25: Scheduling + Templates + Duty Roster (Manager: full access)
    'pos:workforce:templates:read',
    'pos:workforce:templates:create',
    'pos:workforce:schedules:read',
    'pos:workforce:schedules:create',
    'pos:workforce:schedules:publish',
    'pos:workforce:coverage-rules:read',
    'pos:workforce:coverage-rules:create',
    // M26: Payroll Engine + Pay Runs + Payslips (Manager: full access except pay)
    'pos:payroll:components:read',
    'pos:payroll:components:create',
    'pos:payroll:adjustments:read',
    'pos:payroll:adjustments:create',
    'pos:payroll:runs:read',
    'pos:payroll:runs:build',
    'pos:payroll:runs:approve',
    'pos:payroll:slips:read',
    // M27: Staff Insights + Awards + Promotion Suggestions (Manager: all except weights:update)
    'pos:staff:insights:read',
    'pos:staff:awards:create',
    'pos:staff:awards:read',
    'pos:staff:promotions:generate',
    'pos:staff:promotions:decide',
    'pos:staff:weights:read',
    // M28: Accounting Foundation (Manager: full access — see PERMS-2, 2026-08-21)
    //
    // The `:create`/`:periods:create` trio here predates C-21 (M28-era) and was the
    // subject of finding C-27 — an un-audited grant the 2026-08-20 cutover never
    // reviewed. Batch 4 (PERMS-2) resolves C-27 by owner decision: Manager has full
    // access to everything it is responsible for, so this M28/M29 block is widened to
    // match Accountant's full grant rather than narrowed. See CLAUDE.md C-27 correction
    // note and ai/BACKEND_GAP_BATCH4_COMPLETION_REPORT.md.
    'pos:accounting:accounts:read',
    'pos:accounting:accounts:create',
    'pos:accounting:cost-centers:read',
    'pos:accounting:cost-centers:create',
    'pos:accounting:periods:read',
    'pos:accounting:periods:create',
    'pos:accounting:periods:open',
    'pos:accounting:posting-source-maps:read',
    'pos:accounting:posting-source-maps:update',
    'pos:accounting:tax-config:read',
    'pos:accounting:tax-config:update',
    // M29: General Ledger (Manager: full access — see PERMS-2, 2026-08-21)
    'pos:accounting:journals:read',
    'pos:accounting:journals:create',
    'pos:accounting:journals:reverse',
    'pos:accounting:posting:replay',
    'pos:accounting:posting-runs:read',
    'pos:accounting:posting-errors:read',
    'pos:accounting:posting-errors:resolve',
    // M40: Alerts + Digests + Real-Time Owner Views (Manager: ops-day-to-day)
    'alerts:read',
    'alerts:rule:write',
    'alerts:channel:read',
    'alerts:test',
    'alerts:delivery:read',
    'alerts:delivery:retry',
    'alerts:digest:read',
    'alerts:digest:write',
    // M41 (Manager: replay/retry/resolve, no idempotency:inspect)
    'sync:jobs:read',
    'sync:jobs:write',
    'sync:jobs:retry',
    'sync:conflicts:read',
    'sync:conflicts:resolve',
    // M42 (Manager: read flags + maintenance, run training; cannot mutate flags / windows / audit log)
    'flags:read',
    'maintenance:read',
    'training:session:start',
    'training:session:read',
    'training:session:end',
    // BG1: Manager can resend/revoke invites and onboard frontline staff
    // B6/C-22: onboarding:read/write closes the C-31 gap for Manager too — the B6
    // Staff UI's "invite staff" action needs a real create path (see
    // docs/manager-settings-docs/STAFF_LIFECYCLE.md, Path B).
    'onboarding:read',
    'onboarding:write',
    'onboarding:invitation:write',
    'hr:frontline-staff:create',
    // BG1.1: Manager can inspect + reset + enable/disable frontline Quick PINs
    'auth:quick-pin:read',
    'auth:quick-pin:write',
    // B6.7: Manager-facing credential reset (docs/manager-settings-docs/CREDENTIAL_RESET.md)
    'auth:credential-reset:read',
    'auth:credential-reset:write',
    // BG2: Unified Approvals Inbox + Global Audit Timeline (Manager: full)
    'approvals:read',
    'approvals:decide',
    'audit:read',
    // BG4.A: Receipts surface (Manager: full)
    'pos:receipt:read',
    'pos:receipt:reprint',
    'pos:receipt:send',
    // BG4.B: POS Order Handoff (Manager: full)
    'pos:order:split',
    'pos:order:merge',
    'pos:order:transfer',
    'pos:order:item:void',
    'pos:order:move-items',
    // BG5: Device / Printer / Terminal Registry (Manager: full)
    'devices:read',
    'devices:write',
    'devices:status:write',
    'devices:routes:write',
    'devices:terminals:write',
    // BG6: Unified export/download facade (Manager: full)
    'exports:read',
    'exports:write',
    'exports:download',
    // PERMS-2 (backend gap batch 4, 2026-08-21) — SUPERSEDES the C-21 (2026-08-20)
    // read-only OD-9 resolution below. The owner has decided Manager has full access
    // to everything it is responsible for, which includes accounting: Manager now
    // holds every one of the 36 C-21 strings, matching Accountant. The former
    // `C21_ACCOUNTING_FINANCE_MANAGER_READ` (15-string) constant is retained in this
    // file for historical reference only — it is no longer referenced by any role.
    ...C21_ACCOUNTING_FINANCE_ALL,
  ],
  Accountant: [
    'identity:user:read',
    'identity:session:read',
    'identity:access-matrix:read',
    'tenancy:org:read',
    'tenancy:branch:read',
    'pos:discount:read',
    'pos:payment:read',
    'pos:refund:read',
    'pos:shift:read',
    'pos:till:read',
    'pos:reservation:read',
    'pos:reservation:deposit:read',
    'pos:event:read',
    'pos:event:booking:read',
    'pos:event:ticket:read',
    // M18: Anomaly Detection + Anti-Theft (read-only for Accountant)
    'pos:analytics:anomalies:read',
    'pos:analytics:risk-dashboard:read',
    'pos:analytics:thresholds:read',
    // M19: Dashboards (read-only for Accountant)
    'pos:dash:today-summary:read',
    // M20: Reporting (Accountant: history + exports + download)
    'pos:reports:daily-sales:generate',
    'pos:reports:payment-mix:generate',
    'pos:reports:exports:read',
    'pos:reports:exports:download',
    'pos:reports:history:read',
    // M20.1: Reporting Depth Expansion (Accountant: financial-relevant reports)
    'pos:reports:sales-by-category:generate',
    'pos:reports:sales-by-hour:generate',
    'pos:reports:discounts:generate',
    'pos:reports:refunds:generate',
    'pos:reports:cash-variance:generate',
    'pos:reports:cash-movements:generate',
    'pos:reports:stock-variance:generate',
    'pos:reports:catalog:read',
    // M21: Customer Feedback (Accountant: read-only)
    'pos:feedback:read',
    'pos:feedback:nps:read',
    // M22: Documents + Uploads + Attachments (Accountant: upload/read/download for financial docs)
    'pos:documents:upload',
    'pos:documents:read',
    'pos:documents:download',
    'pos:documents:link',
    // M23: Employees + Contracts + HR Core (Accountant: read-only for payroll context)
    'pos:hr:employees:read',
    'pos:hr:contracts:read',
    'pos:hr:compensation:read',
    // M24: Attendance + Leave (Accountant: read-only for attendance/leave)
    'pos:hr:attendance:read',
    'pos:hr:leave:read',
    // M26: Payroll Engine (Accountant: read-only for payroll + slips)
    'pos:payroll:components:read',
    'pos:payroll:adjustments:read',
    'pos:payroll:runs:read',
    'pos:payroll:slips:read',
    // M28: Accounting Foundation (Accountant: full access — primary domain)
    'pos:accounting:accounts:read',
    'pos:accounting:accounts:create',
    'pos:accounting:cost-centers:read',
    'pos:accounting:cost-centers:create',
    'pos:accounting:periods:read',
    'pos:accounting:periods:create',
    'pos:accounting:periods:open',
    'pos:accounting:posting-source-maps:read',
    'pos:accounting:posting-source-maps:update',
    'pos:accounting:tax-config:read',
    'pos:accounting:tax-config:update',
    // M29: General Ledger (Accountant: full access — primary domain)
    'pos:accounting:journals:read',
    'pos:accounting:journals:create',
    'pos:accounting:journals:reverse',
    'pos:accounting:posting:replay',
    'pos:accounting:posting-runs:read',
    'pos:accounting:posting-errors:read',
    'pos:accounting:posting-errors:resolve',
    // M40: Alerts + Digests + Real-Time Owner Views (Accountant: read-focused)
    'alerts:read',
    'alerts:channel:read',
    'alerts:delivery:read',
    'alerts:digest:read',
    // M41 (Accountant: read-only)
    'sync:jobs:read',
    'sync:conflicts:read',
    // M42 (Accountant: read-only)
    'flags:read',
    'maintenance:read',
    'training:session:read',
    // BG6: Unified export/download facade (Accountant: full — primary consumer)
    'exports:read',
    'exports:write',
    'exports:download',
    // C-21 permissions cutover (2026-08-20) — Accountant: FULL on the accounting/finance
    // surface. AP, AR, bank reconciliation, period close and budgets are this role's
    // primary domain; it already held M28/M29 in full.
    ...C21_ACCOUNTING_FINANCE_ALL,
  ],
  Supervisor: [
    // T2 phase 1 (E2): sold out, back on, a number left
    'pos:menu:availability:write',
    'identity:user:read',
    'identity:session:read',
    'identity:access-matrix:read',
    'tenancy:org:read',
    'tenancy:branch:read',
    'pos:floor:read',
    'pos:floor:write',
    'pos:table:read',
    'pos:table:write',
    'pos:menu:read',
    'pos:menu:write',
    'pos:tax:read',
    'pos:tax:write',
    'pos:recipe:read',
    'pos:recipe:write',
    'pos:cost:read',
    'pos:inventory:read',
    'pos:inventory:write',
    'pos:inventory:adjust',
    'pos:orders:read',
    'pos:orders:write',
    'pos:orders:close',
    'pos:orders:void',
    // Supervisor order-handoff exceptions (split / move / merge) performed inside
    // the Floor table workspace (Supervisor Reconstruction Prompt 3B1).
    'pos:order:split',
    'pos:order:merge',
    'pos:order:move-items',
    // Supervisor Reconstruction Prompt 3B2 — safe table transfer inside the Floor
    // workspace. NOTE: `pos:order:transfer` is a single backend gate covering BOTH
    // POST /pos/orders/:id/transfer-table AND .../transfer-server. Only the
    // transfer-table UI is exposed to Supervisor; transfer-server stays deferred
    // (no safe branch-scoped server selector yet — see docs/DECISIONS.md). The
    // transfer-server endpoint therefore becomes API-reachable for Supervisor but
    // has no UI; it is audit-logged and requires an active same-branch membership.
    'pos:order:transfer',
    'pos:order:item:void',
    'pos:kds:read',
    'pos:kds:write',
    'pos:kds:sla:write',
    'pos:discount:request',
    'pos:discount:approve',
    'pos:discount:read',
    'pos:payment:create',
    'pos:payment:close',
    'pos:payment:intent',
    'pos:payment:read',
    'pos:payment:manual-reference',
    'pos:payment:cancel',
    'pos:payment:override',
    'pos:refund:create',
    'pos:refund:approve',
    'pos:refund:read',
    'pos:void:postclose',
    'pos:shift:open',
    'pos:shift:close',
    'pos:shift:read',
    'pos:till:open',
    'pos:till:reconcile',
    'pos:till:safe-drop',
    'pos:till:read',
    'pos:reservation:create',
    'pos:reservation:read',
    'pos:reservation:confirm',
    'pos:reservation:seat',
    'pos:reservation:cancel',
    'pos:reservation:no-show',
    'pos:reservation:deposit:record',
    'pos:reservation:deposit:read',
    'pos:reservation:update',
    'pos:reservation:table:assign',
    'pos:event:create',
    'pos:event:read',
    'pos:event:update',
    'pos:event:publish',
    'pos:event:close',
    'pos:event:booking:create',
    'pos:event:booking:read',
    'pos:event:booking:cancel',
    'pos:event:ticket:issue',
    'pos:event:ticket:read',
    'pos:event:checkin',
    'pos:event:portal:read',
    // M18: Anomaly Detection + Anti-Theft (Supervisor: read + acknowledge + recalculate)
    'pos:analytics:anomalies:read',
    'pos:analytics:anomalies:acknowledge',
    'pos:analytics:risk-dashboard:read',
    'pos:analytics:anomalies:recalculate',
    'pos:analytics:thresholds:read',
    // M19: Operational Dashboards (Supervisor: manager + today-summary + stream)
    'pos:dash:manager:read',
    'pos:dash:today-summary:read',
    'pos:dash:stream:read',
    // M20: Reporting (Supervisor: shift-end + daily-sales + top-items + history + exports)
    'pos:reports:shift-end:generate',
    'pos:reports:daily-sales:generate',
    'pos:reports:top-items:generate',
    'pos:reports:exports:read',
    'pos:reports:exports:download',
    'pos:reports:history:read',
    // M20.1: Reporting Depth Expansion (Supervisor: operational reports)
    'pos:reports:sales-by-category:generate',
    'pos:reports:sales-by-hour:generate',
    'pos:reports:discounts:generate',
    'pos:reports:voids:generate',
    'pos:reports:refunds:generate',
    'pos:reports:cash-variance:generate',
    'pos:reports:cash-movements:generate',
    'pos:reports:low-stock:generate',
    'pos:reports:staff-operations:generate',
    'pos:reports:catalog:read',
    // M21: Customer Feedback + NPS + QR Follow-up
    'pos:feedback:read',
    'pos:feedback:request:create',
    'pos:feedback:tag',
    'pos:feedback:acknowledge',
    'pos:feedback:resolve',
    'pos:feedback:nps:read',
    'pos:feedback:request:cancel',
    'pos:feedback:analytics:read',
    // M22: Documents + Uploads + Attachments (Supervisor: upload/read/download/link/delete)
    'pos:documents:upload',
    'pos:documents:read',
    'pos:documents:download',
    'pos:documents:delete',
    'pos:documents:link',
    // M23: Employees + Contracts + HR Core (Supervisor: read employees + contracts)
    'pos:hr:employees:read',
    'pos:hr:contracts:read',
    'pos:hr:positions:read',
    // M24: Attendance + Leave + Shift Swaps (Supervisor: clock, read, review leave, approve swaps)
    'pos:hr:attendance:clock',
    'pos:hr:attendance:read',
    'pos:hr:leave:create',
    'pos:hr:leave:read',
    'pos:hr:leave:review',
    'pos:hr:shift-swaps:create',
    'pos:hr:shift-swaps:read',
    'pos:hr:shift-swaps:approve',
    'pos:hr:attendance-policy:read',
    // M25: Scheduling + Templates + Duty Roster (Supervisor: read + create schedules)
    'pos:workforce:templates:read',
    'pos:workforce:schedules:read',
    'pos:workforce:schedules:create',
    'pos:workforce:coverage-rules:read',
    // M26: Payroll — none for Supervisor (T6, R14: payroll is finance; see rights-rulings.ts)
    // M27: Staff Insights (Supervisor: read insights + awards only)
    'pos:staff:insights:read',
    'pos:staff:awards:read',
  ],
  Cashier: [
    'identity:user:read',
    'tenancy:branch:read',
    'pos:floor:read',
    'pos:table:read',
    'pos:menu:read',
    'pos:tax:read',
    'pos:inventory:read',
    'pos:orders:read',
    'pos:orders:write',
    'pos:kds:read',
    'pos:kds:write',
    'pos:discount:request',
    'pos:discount:read',
    'pos:payment:create',
    'pos:payment:close',
    'pos:orders:close',
    'pos:payment:intent',
    'pos:payment:read',
    'pos:payment:manual-reference',
    'pos:payment:cancel',
    'pos:refund:create',
    'pos:refund:read',
    'pos:shift:open',
    'pos:shift:close',
    'pos:shift:read',
    'pos:till:open',
    'pos:till:reconcile',
    'pos:till:safe-drop',
    'pos:till:read',
    'pos:reservation:create',
    'pos:reservation:read',
    'pos:reservation:confirm',
    'pos:reservation:seat',
    'pos:reservation:deposit:record',
    'pos:reservation:deposit:read',
    'pos:reservation:table:assign',
    'pos:event:read',
    'pos:event:booking:create',
    'pos:event:booking:read',
    'pos:event:ticket:issue',
    'pos:event:ticket:read',
    'pos:event:checkin',
    'pos:event:portal:read',
    // M21: Customer Feedback (Cashier: create requests + read)
    'pos:feedback:read',
    'pos:feedback:request:create',
    // M22: Documents (Cashier: read only)
    'pos:documents:read',
    // M24: Attendance + Leave + Shift Swaps (Cashier: clock + own leave/swap)
    'pos:hr:attendance:clock',
    'pos:hr:attendance:read',
    'pos:hr:leave:create',
    'pos:hr:leave:read',
    'pos:hr:shift-swaps:create',
    'pos:hr:shift-swaps:read',
    // M25: Scheduling (Cashier: read-only roster)
    'pos:workforce:templates:read',
    'pos:workforce:schedules:read',
    // M26: Payroll — own slips at GET /api/payroll/my-slips, no key (T6, rights-rulings.ts)
    // BG4.A: Receipts surface (Cashier: read + reprint + send)
    'pos:receipt:read',
    'pos:receipt:reprint',
    'pos:receipt:send',
    // BG4.B: POS Order Handoff (Cashier: split + merge + transfer + move-items)
    'pos:order:split',
    'pos:order:merge',
    'pos:order:transfer',
    'pos:order:move-items',
    // BG5: Device / Printer / Terminal Registry (Cashier: read-only)
    'devices:read',
  ],
  Chef: [
    // T2 phase 1 (E2): sold out, back on, a number left
    'pos:menu:availability:write',
    'identity:user:read',
    'tenancy:branch:read',
    'pos:floor:read',
    'pos:table:read',
    'pos:menu:read',
    'pos:tax:read',
    'pos:recipe:read',
    'pos:cost:read',
    'pos:inventory:read',
    'pos:orders:read',
    'pos:kds:read',
    'pos:kds:write',
    'pos:discount:read',
    'pos:payment:read',
    'pos:refund:read',
    'pos:shift:read',
    'pos:till:read',
    'pos:reservation:read',
    'pos:event:read',
  ],
  Waiter: [
    'identity:user:read',
    'tenancy:branch:read',
    'pos:floor:read',
    'pos:table:read',
    'pos:menu:read',
    'pos:tax:read',
    'pos:inventory:read',
    'pos:orders:read',
    'pos:orders:write',
    'pos:kds:read',
    'pos:kds:write',
    'pos:discount:request',
    'pos:discount:read',
    'pos:payment:create',
    'pos:payment:intent',
    'pos:payment:manual-reference',
    'pos:payment:read',
    'pos:refund:create',
    'pos:refund:read',
    'pos:shift:open',
    'pos:shift:close',
    'pos:shift:read',
    'pos:till:open',
    'pos:till:reconcile',
    'pos:till:safe-drop',
    'pos:till:read',
    // Waiter MVP — reservations: read + seat only.
    // Removed (cashier/host scope): pos:reservation:create, :confirm,
    // :deposit:record, :deposit:read, :table:assign.
    'pos:reservation:read',
    'pos:reservation:seat',
    'pos:event:read',
    'pos:event:booking:create',
    'pos:event:booking:read',
    'pos:event:ticket:issue',
    'pos:event:ticket:read',
    'pos:event:checkin',
    'pos:event:portal:read',
    // M21: Customer Feedback (Waiter: create requests + read)
    'pos:feedback:read',
    'pos:feedback:request:create',
    // M22: Documents (Waiter: read only)
    'pos:documents:read',
    // M24: Attendance + Leave + Shift Swaps (Waiter: clock + own leave/swap)
    'pos:hr:attendance:clock',
    'pos:hr:attendance:read',
    'pos:hr:leave:create',
    'pos:hr:leave:read',
    'pos:hr:shift-swaps:create',
    'pos:hr:shift-swaps:read',
    // M25: Scheduling (Waiter: read-only roster)
    'pos:workforce:templates:read',
    'pos:workforce:schedules:read',
    // M26: Payroll — own slips at GET /api/payroll/my-slips, no key (T6, rights-rulings.ts)
    // BG4.A: Receipts surface (Waiter: read + reprint + send)
    'pos:receipt:read',
    'pos:receipt:reprint',
    'pos:receipt:send',
    // Waiter MVP — handoff removed from waiter scope.
    // Removed (cashier scope): pos:order:transfer, pos:order:move-items.
    // BG5: Device / Printer / Terminal Registry (Waiter: read-only)
    'devices:read',
  ],
  Bartender: [
    // T2 phase 1 (E2): sold out, back on, a number left
    'pos:menu:availability:write',
    'identity:user:read',
    'tenancy:branch:read',
    'pos:floor:read',
    'pos:table:read',
    'pos:menu:read',
    'pos:tax:read',
    'pos:inventory:read',
    'pos:orders:read',
    'pos:kds:read',
    'pos:kds:write',
    'pos:discount:read',
    'pos:payment:read',
    'pos:refund:read',
    'pos:shift:read',
    'pos:till:read',
    'pos:reservation:read',
    'pos:event:read',
  ],
  Procurement: [
    'identity:user:read',
    'identity:session:read',
    'tenancy:org:read',
    'tenancy:branch:read',
  ],
  'Stock Manager': [
    'identity:user:read',
    'identity:session:read',
    'tenancy:org:read',
    'tenancy:branch:read',
    'pos:inventory:read',
    'pos:inventory:write',
    'pos:inventory:adjust',
  ],
  'Event Manager': [
    'identity:user:read',
    'identity:session:read',
    'tenancy:org:read',
    'tenancy:branch:read',
    'pos:reservation:create',
    'pos:reservation:read',
    'pos:reservation:confirm',
    'pos:reservation:seat',
    'pos:reservation:cancel',
    'pos:reservation:no-show',
    'pos:reservation:deposit:record',
    'pos:reservation:deposit:read',
    'pos:reservation:update',
    'pos:reservation:table:assign',
    // M21: Customer Feedback (Event Manager: read + create requests + NPS)
    'pos:feedback:read',
    'pos:feedback:request:create',
    'pos:feedback:nps:read',
  ],
};

async function seedRolePermissions(): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  // Batch-fetch all roles and permissions in 2 queries instead of N×M individual lookups
  const allRoles = await prisma.role.findMany();
  const allPermissions = await prisma.permission.findMany();
  const allExisting = await prisma.rolePermission.findMany({
    select: { roleId: true, permissionId: true },
  });

  const roleMap = new Map(allRoles.map((r) => [r.name, r.id]));
  const permMap = new Map(allPermissions.map((p) => [p.action, p.id]));
  const existingSet = new Set(allExisting.map((rp) => `${rp.roleId}|${rp.permissionId}`));

  const toCreate: { roleId: string; permissionId: string }[] = [];

  for (const [roleName, permActions] of Object.entries(ROLE_PERM_MATRIX)) {
    const roleId = roleMap.get(roleName);
    if (!roleId) {
      console.log(`  ⚠️  Role "${roleName}" not found — skipping permissions`);
      continue;
    }

    for (const action of permActions) {
      const permissionId = permMap.get(action);
      if (!permissionId) {
        console.log(`  ⚠️  Permission "${action}" not found — skipping`);
        continue;
      }

      const key = `${roleId}|${permissionId}`;
      if (existingSet.has(key)) {
        skipped++;
      } else {
        toCreate.push({ roleId, permissionId });
        console.log(`  ✅ RolePermission "${roleName}" → "${action}"`);
      }
    }
  }

  if (toCreate.length > 0) {
    const result = await prisma.rolePermission.createMany({
      data: toCreate,
      skipDuplicates: true,
    });
    created = result.count;
  }

  return { created, skipped };
}

/**
 * Explicit revoke table. `seedRolePermissions` only INSERTS — it never deletes — so a
 * grant that was seeded once persists forever unless it is revoked here. Every entry is
 * targeted (one role, an explicit action list) and idempotent (deleteMany of rows that
 * may already be gone).
 *
 * - **Waiter MVP** — the 7 RolePermissions intentionally removed from the Waiter role.
 * - **Manager / FU-1** (2026-08-20 permissions cutover) — `pos:hr:compensation:read`.
 *   Enforces the owner's locked "compensation is excluded from the Manager MVP"
 *   decision at the wire: after this revoke, `GET /api/hr/employees?view=full` returns
 *   403 for a Manager token instead of salary + date of birth + address. Owner and
 *   Accountant keep the grant, so `GET /api/hr/compensation-profiles` and the full
 *   employee view stay reachable for the roles that are supposed to have them.
 */
const REVOKED_ROLE_PERMISSIONS: { role: string; reason: string; actions: string[] }[] = [
  {
    role: 'Waiter',
    reason: 'Waiter MVP scope tightening',
    actions: [
      'pos:reservation:create',
      'pos:reservation:confirm',
      'pos:reservation:deposit:record',
      'pos:reservation:deposit:read',
      'pos:reservation:table:assign',
      'pos:order:transfer',
      'pos:order:move-items',
    ],
  },
  {
    role: 'Manager',
    reason: 'FU-1 — compensation excluded from the Manager MVP (permissions cutover)',
    actions: ['pos:hr:compensation:read'],
  },
];

async function revokeStaleRolePermissions(): Promise<{ revoked: number }> {
  let revoked = 0;

  for (const entry of REVOKED_ROLE_PERMISSIONS) {
    const role = await prisma.role.findUnique({ where: { name: entry.role } });
    if (!role) {
      console.log(`  ⚠️  Role "${entry.role}" not found — skipping revoke`);
      continue;
    }

    const perms = await prisma.permission.findMany({
      where: { action: { in: entry.actions } },
      select: { id: true, action: true },
    });
    if (perms.length === 0) continue;

    const result = await prisma.rolePermission.deleteMany({
      where: {
        roleId: role.id,
        permissionId: { in: perms.map((p) => p.id) },
      },
    });
    revoked += result.count;

    for (const p of perms) {
      console.log(
        `  ⛔ RolePermission "${entry.role}" → "${p.action}" (revoked if present — ${entry.reason})`,
      );
    }
  }

  return { revoked };
}
// PINs for testing (before hashing): Owner=1234, Manager=2345, Cashier=3456, Chef=4567, Waiter=5678, Accountant=6789

interface DemoUser {
  email: string;
  password: string;
  pin: string;
  firstName: string;
  lastName: string;
  roleName: string;
}

const DEMO_USERS: DemoUser[] = [
  {
    email: 'owner@demo.local',
    password: 'Owner#123',
    pin: '1234',
    firstName: 'Demo',
    lastName: 'Owner',
    roleName: 'Owner',
  },
  {
    email: 'manager@demo.local',
    password: 'Manager#123',
    pin: '2345',
    firstName: 'Demo',
    lastName: 'Manager',
    roleName: 'Manager',
  },
  {
    email: 'accountant@demo.local',
    password: 'Accountant#123',
    pin: '6789',
    firstName: 'Demo',
    lastName: 'Accountant',
    roleName: 'Accountant',
  },
  {
    // B5.7-GAP: added so Supervisor — the role closest to Manager and
    // therefore the likeliest to hold an accidental grant — is reliably
    // available for cross-role testing without a separate demo-import step.
    // Previously only Owner/Manager/Accountant/Cashier/Chef/Waiter were
    // seeded here; this file already carried an acknowledging comment near
    // DEMO_QUICK_PINS ("We don't seed a supervisor user in M2").
    email: 'supervisor@demo.local',
    password: 'Supervisor#123',
    pin: '7890',
    firstName: 'Demo',
    lastName: 'Supervisor',
    roleName: 'Supervisor',
  },
  {
    email: 'cashier@demo.local',
    password: 'Cashier#123',
    pin: '3456',
    firstName: 'Demo',
    lastName: 'Cashier',
    roleName: 'Cashier',
  },
  {
    email: 'chef@demo.local',
    password: 'Chef#123',
    pin: '4567',
    firstName: 'Demo',
    lastName: 'Chef',
    roleName: 'Chef',
  },
  {
    email: 'waiter@demo.local',
    password: 'Waiter#123',
    pin: '5678',
    firstName: 'Demo',
    lastName: 'Waiter',
    roleName: 'Waiter',
  },
];

async function seedUsers(): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  for (const demo of DEMO_USERS) {
    const existing = await prisma.user.findUnique({ where: { email: demo.email } });
    if (existing) {
      console.log(`  ⏭  User "${demo.email}" already exists — skipped`);
      skipped++;
      continue;
    }

    const passwordHash = await bcrypt.hash(demo.password, SALT_ROUNDS);
    const pinHash = await bcrypt.hash(demo.pin, SALT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        email: demo.email,
        passwordHash,
        pinHash,
        firstName: demo.firstName,
        lastName: demo.lastName,
      },
    });

    // Assign role
    const role = await prisma.role.findUnique({ where: { name: demo.roleName } });
    if (role) {
      await prisma.userRole.create({
        data: { userId: user.id, roleId: role.id },
      });
      console.log(`  ✅ User "${demo.email}" created with role "${demo.roleName}"`);
    } else {
      console.log(`  ✅ User "${demo.email}" created (role "${demo.roleName}" not found)`);
    }

    created++;
  }

  return { created, skipped };
}

// ── Seed History ──

async function recordSeedRun(seedName: string, details: string): Promise<void> {
  await prisma.seedHistory.upsert({
    where: { seedName },
    update: { runAt: new Date(), details },
    create: { seedName, status: 'completed', details },
  });
}

// ── M3: Organization + Branches + Memberships ──

const ORG_SEED = {
  name: 'Nimbus Restaurant Group',
  slug: 'nimbus',
  legalName: 'Nimbus Restaurant Group LLC',
};

const BRANCHES_SEED = [
  { name: 'Main Branch', code: 'MAIN', slug: 'main', timezone: 'UTC', currencyCode: 'USD' },
  {
    name: 'Downtown Branch',
    code: 'DOWNTOWN',
    slug: 'downtown',
    timezone: 'UTC',
    currencyCode: 'USD',
  },
];

// owner + manager → both branches, accountant → both branches (org visibility)
// cashier, chef, waiter → Main Branch only
const MEMBERSHIP_SEED: {
  email: string;
  roleName: string;
  branchCodes: string[];
  defaultBranch: string;
}[] = [
    {
      email: 'owner@demo.local',
      roleName: 'Owner',
      branchCodes: ['MAIN', 'DOWNTOWN'],
      defaultBranch: 'MAIN',
    },
    {
      email: 'manager@demo.local',
      roleName: 'Manager',
      branchCodes: ['MAIN', 'DOWNTOWN'],
      defaultBranch: 'MAIN',
    },
    {
      email: 'accountant@demo.local',
      roleName: 'Accountant',
      branchCodes: ['MAIN', 'DOWNTOWN'],
      defaultBranch: 'MAIN',
    },
    {
      // Same branch shape as Manager (both branches) — Supervisor is the
      // role closest to Manager, so testing it against the same branch set
      // is the more informative cross-role check.
      email: 'supervisor@demo.local',
      roleName: 'Supervisor',
      branchCodes: ['MAIN', 'DOWNTOWN'],
      defaultBranch: 'MAIN',
    },
    {
      email: 'cashier@demo.local',
      roleName: 'Cashier',
      branchCodes: ['MAIN'],
      defaultBranch: 'MAIN',
    },
    { email: 'chef@demo.local', roleName: 'Chef', branchCodes: ['MAIN'], defaultBranch: 'MAIN' },
    { email: 'waiter@demo.local', roleName: 'Waiter', branchCodes: ['MAIN'], defaultBranch: 'MAIN' },
  ];

async function seedOrganization(): Promise<{ orgId: string; created: boolean }> {
  const existing = await prisma.organization.findUnique({ where: { slug: ORG_SEED.slug } });
  if (existing) {
    console.log(`  ⏭  Organization "${ORG_SEED.name}" already exists — skipped`);
    return { orgId: existing.id, created: false };
  }

  const org = await prisma.organization.create({
    data: {
      name: ORG_SEED.name,
      slug: ORG_SEED.slug,
      legalName: ORG_SEED.legalName,
    },
  });
  console.log(`  ✅ Organization "${ORG_SEED.name}" created`);
  return { orgId: org.id, created: true };
}

async function seedBranches(orgId: string): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  for (const branch of BRANCHES_SEED) {
    const existing = await prisma.branch.findUnique({
      where: { organizationId_code: { organizationId: orgId, code: branch.code } },
    });
    if (existing) {
      console.log(`  ⏭  Branch "${branch.name}" already exists — skipped`);
      skipped++;
      continue;
    }

    await prisma.branch.create({
      data: {
        organizationId: orgId,
        name: branch.name,
        code: branch.code,
        slug: branch.slug,
        timezone: branch.timezone,
        currencyCode: branch.currencyCode,
      },
    });
    console.log(`  ✅ Branch "${branch.name}" created`);
    created++;
  }

  return { created, skipped };
}

async function seedMemberships(orgId: string): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  for (const ms of MEMBERSHIP_SEED) {
    const user = await prisma.user.findUnique({ where: { email: ms.email } });
    if (!user) {
      console.log(`  ⚠️  User "${ms.email}" not found — skipping membership`);
      continue;
    }

    const role = await prisma.role.findUnique({ where: { name: ms.roleName } });
    if (!role) {
      console.log(`  ⚠️  Role "${ms.roleName}" not found — skipping membership`);
      continue;
    }

    for (const code of ms.branchCodes) {
      const branch = await prisma.branch.findUnique({
        where: { organizationId_code: { organizationId: orgId, code } },
      });
      if (!branch) {
        console.log(`  ⚠️  Branch code "${code}" not found — skipping`);
        continue;
      }

      const existing = await prisma.membership.findUnique({
        where: { userId_branchId: { userId: user.id, branchId: branch.id } },
      });
      if (existing) {
        skipped++;
        continue;
      }

      const isDefault = code === ms.defaultBranch;

      // If setting default, unset any prior defaults for this user in this org
      if (isDefault) {
        await prisma.membership.updateMany({
          where: { userId: user.id, organizationId: orgId, isDefaultBranch: true },
          data: { isDefaultBranch: false },
        });
      }

      await prisma.membership.create({
        data: {
          userId: user.id,
          organizationId: orgId,
          branchId: branch.id,
          roleId: role.id,
          isDefaultBranch: isDefault,
        },
      });
      console.log(
        `  ✅ Membership: "${ms.email}" → "${branch.name}" (${ms.roleName})${isDefault ? ' [default]' : ''}`,
      );
      created++;
    }
  }

  return { created, skipped };
}

// ── M3.1: Quick PIN Seed ──

const QUICK_PIN_PEPPER = process.env.QUICK_PIN_PEPPER || 'nimbus-dev-pin-pepper';

// Deterministic demo PINs for testing (NOT used in production)
const DEMO_QUICK_PINS: {
  email: string;
  pin: string;
  tier: 'LOW_6' | 'HIGH_8';
  pinLength: number;
}[] = [
    { email: 'waiter@demo.local', pin: '123456', tier: 'LOW_6', pinLength: 6 },
    { email: 'cashier@demo.local', pin: '654321', tier: 'LOW_6', pinLength: 6 },
    { email: 'manager@demo.local', pin: '12345678', tier: 'HIGH_8', pinLength: 8 },
    // B5.7-GAP: supervisor@demo.local is now seeded above (DEMO_USERS); same
    // HIGH_8 tier as Manager, the role it sits closest to.
    { email: 'supervisor@demo.local', pin: '87654321', tier: 'HIGH_8', pinLength: 8 },
  ];

function derivePinLookupHash(pepper: string, branchId: string, pin: string): string {
  return crypto.createHmac('sha256', pepper).update(`${branchId}:${pin}`).digest('hex');
}

async function seedQuickPins(orgId: string): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  // Get the MAIN branch for lookup hash derivation
  const mainBranch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: 'MAIN' } },
  });

  if (!mainBranch) {
    console.log('  ⚠️  Main branch not found — skipping quick PIN seed');
    return { created: 0, skipped: 0 };
  }

  for (const demo of DEMO_QUICK_PINS) {
    const user = await prisma.user.findUnique({ where: { email: demo.email } });
    if (!user) {
      console.log(`  ⚠️  User "${demo.email}" not found — skipping quick PIN`);
      continue;
    }

    // Skip if already has quick PIN (idempotent)
    if (user.quickPinEnabled && user.quickPinHash) {
      console.log(`  ⏭  User "${demo.email}" already has quick PIN — skipped`);
      skipped++;
      continue;
    }

    const pinHash = await bcrypt.hash(demo.pin, SALT_ROUNDS);
    const lookupHash = derivePinLookupHash(QUICK_PIN_PEPPER, mainBranch.id, demo.pin);

    // Check for lookup hash collision
    const collision = await prisma.user.findUnique({ where: { pinLookupHash: lookupHash } });
    if (collision && collision.id !== user.id) {
      console.log(`  ⚠️  Lookup hash collision for "${demo.email}" — skipping`);
      skipped++;
      continue;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        quickPinHash: pinHash,
        pinLookupHash: lookupHash,
        pinLength: demo.pinLength,
        pinTier: demo.tier,
        quickPinEnabled: true,
        lastPinChangedAt: new Date(),
        quickPinIssuedAt: new Date(),
        displayName: `${user.firstName} ${user.lastName}`,
        failedPinAttempts: 0,
        pinLockedUntil: null,
      },
    });
    console.log(`  ✅ Quick PIN set for "${demo.email}" (${demo.tier}, ${demo.pinLength}-digit)`);
    created++;
  }

  return { created, skipped };
}

// ── M4: OrgSettings Seed ──

const ORG_SETTINGS_DEFAULTS = {
  vatPercent: 18.0,
  currency: 'UGX',
  discountApprovalThreshold: 5000,
  reservationHoldMinutes: 30,
  showCostToChef: false,
  anomalyThresholds: { lateVoidMin: 5, heavyDiscountUGX: 5000 },
  rounding: { mode: 'NEAREST', increment: 100 },
  taxMatrix: { defaultVatPct: 18, categories: [] },
  platformAccess: { useRoleDefaults: true },
  attendance: { autoClockOutHours: 16 },
  inventoryTolerance: { variancePct: 2 },
};

async function seedOrgSettings(orgId: string): Promise<{ created: boolean }> {
  const existing = await prisma.orgSettings.findUnique({ where: { orgId } });
  if (existing) {
    console.log(`  ⏭  OrgSettings for org "${orgId}" already exists — skipped`);
    return { created: false };
  }

  await prisma.orgSettings.create({
    data: {
      orgId,
      vatPercent: ORG_SETTINGS_DEFAULTS.vatPercent,
      currency: ORG_SETTINGS_DEFAULTS.currency,
      discountApprovalThreshold: ORG_SETTINGS_DEFAULTS.discountApprovalThreshold,
      reservationHoldMinutes: ORG_SETTINGS_DEFAULTS.reservationHoldMinutes,
      showCostToChef: ORG_SETTINGS_DEFAULTS.showCostToChef,
      anomalyThresholds: ORG_SETTINGS_DEFAULTS.anomalyThresholds,
      rounding: ORG_SETTINGS_DEFAULTS.rounding,
      taxMatrix: ORG_SETTINGS_DEFAULTS.taxMatrix,
      platformAccess: ORG_SETTINGS_DEFAULTS.platformAccess,
      attendance: ORG_SETTINGS_DEFAULTS.attendance,
      inventoryTolerance: ORG_SETTINGS_DEFAULTS.inventoryTolerance,
    },
  });
  console.log(`  ✅ OrgSettings created for org "${orgId}"`);
  return { created: true };
}

async function seedExchangeRate(
  orgId: string,
  creatorEmail: string,
): Promise<{ created: boolean }> {
  // Check if any exchange rate already exists for this org
  const existing = await prisma.exchangeRate.findFirst({ where: { orgId } });
  if (existing) {
    console.log(`  ⏭  ExchangeRate for org already exists — skipped`);
    return { created: false };
  }

  const creator = await prisma.user.findUnique({ where: { email: creatorEmail } });

  await prisma.exchangeRate.create({
    data: {
      orgId,
      baseCurrencyCode: 'USD',
      quoteCurrencyCode: 'UGX',
      rate: 3700.0,
      effectiveAt: new Date(),
      createdById: creator?.id ?? null,
    },
  });
  console.log(`  ✅ ExchangeRate USD/UGX seeded`);
  return { created: true };
}

// ── M5: Floor Plans + Tables Seed ──

import {
  TableStatus,
  MenuItemType,
  PrepStation,
  MenuSection,
  ServingFormat,
  OrderStatus,
  ServiceType,
} from '@prisma/client';

const FLOOR_PLANS_SEED = [
  {
    name: 'Main Dining',
    data: {
      layout: 'grid',
      width: 800,
      height: 600,
      zones: [
        { name: 'Window Side', x: 0, y: 0, w: 400, h: 300 },
        { name: 'Center', x: 400, y: 0, w: 400, h: 600 },
      ],
    },
  },
  {
    name: 'Patio',
    data: {
      layout: 'freeform',
      width: 600,
      height: 400,
      zones: [{ name: 'Outdoor', x: 0, y: 0, w: 600, h: 400 }],
    },
  },
];

interface TableSeed {
  label: string;
  capacity: number;
  status: TableStatus;
  floorPlanName: string;
  metadata?: Record<string, unknown>;
}

const TABLES_SEED: TableSeed[] = [
  {
    label: 'T1',
    capacity: 4,
    status: TableStatus.AVAILABLE,
    floorPlanName: 'Main Dining',
    metadata: { x: 50, y: 50, shape: 'round' },
  },
  {
    label: 'T2',
    capacity: 4,
    status: TableStatus.AVAILABLE,
    floorPlanName: 'Main Dining',
    metadata: { x: 150, y: 50, shape: 'round' },
  },
  {
    label: 'T3',
    capacity: 2,
    status: TableStatus.AVAILABLE,
    floorPlanName: 'Main Dining',
    metadata: { x: 250, y: 50, shape: 'square' },
  },
  {
    label: 'T4',
    capacity: 4,
    status: TableStatus.AVAILABLE,
    floorPlanName: 'Main Dining',
    metadata: { x: 350, y: 50, shape: 'round' },
  },
  {
    label: 'T5',
    capacity: 6,
    status: TableStatus.AVAILABLE,
    floorPlanName: 'Main Dining',
    metadata: { x: 450, y: 50, shape: 'rectangle' },
  },
  {
    label: 'T6',
    capacity: 4,
    status: TableStatus.AVAILABLE,
    floorPlanName: 'Main Dining',
    metadata: { x: 550, y: 50, shape: 'round' },
  },
  {
    label: 'T7',
    capacity: 2,
    status: TableStatus.AVAILABLE,
    floorPlanName: 'Main Dining',
    metadata: { x: 50, y: 200, shape: 'square' },
  },
  {
    label: 'T8',
    capacity: 4,
    status: TableStatus.OCCUPIED,
    floorPlanName: 'Main Dining',
    metadata: { x: 150, y: 200, shape: 'round' },
  },
  {
    label: 'T9',
    capacity: 6,
    status: TableStatus.AVAILABLE,
    floorPlanName: 'Main Dining',
    metadata: { x: 250, y: 200, shape: 'rectangle' },
  },
  {
    label: 'T10',
    capacity: 8,
    status: TableStatus.AVAILABLE,
    floorPlanName: 'Main Dining',
    metadata: { x: 350, y: 200, shape: 'rectangle' },
  },
  {
    label: 'VIP-1',
    capacity: 6,
    status: TableStatus.RESERVED,
    floorPlanName: 'Main Dining',
    metadata: { x: 550, y: 200, shape: 'booth' },
  },
  {
    label: 'VIP-2',
    capacity: 8,
    status: TableStatus.AVAILABLE,
    floorPlanName: 'Main Dining',
    metadata: { x: 650, y: 200, shape: 'booth' },
  },
  {
    label: 'P1',
    capacity: 4,
    status: TableStatus.AVAILABLE,
    floorPlanName: 'Patio',
    metadata: { x: 50, y: 50, shape: 'round' },
  },
  {
    label: 'P2',
    capacity: 4,
    status: TableStatus.AVAILABLE,
    floorPlanName: 'Patio',
    metadata: { x: 200, y: 50, shape: 'round' },
  },
  {
    label: 'P3',
    capacity: 2,
    status: TableStatus.CLEANING,
    floorPlanName: 'Patio',
    metadata: { x: 350, y: 50, shape: 'square' },
  },
];

async function seedFloorPlans(
  orgId: string,
  branchCode: string,
): Promise<{ floorPlanIds: Record<string, string>; created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;
  const floorPlanIds: Record<string, string> = {};

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping floor plans`);
    return { floorPlanIds, created: 0, skipped: 0 };
  }

  for (const fp of FLOOR_PLANS_SEED) {
    const existing = await prisma.floorPlan.findFirst({
      where: { branchId: branch.id, orgId, name: fp.name },
    });
    if (existing) {
      console.log(`  ⏭  FloorPlan "${fp.name}" already exists — skipped`);
      floorPlanIds[fp.name] = existing.id;
      skipped++;
      continue;
    }

    const created_fp = await prisma.floorPlan.create({
      data: {
        orgId,
        branchId: branch.id,
        name: fp.name,
        data: fp.data as any,
      },
    });
    console.log(`  ✅ FloorPlan "${fp.name}" created`);
    floorPlanIds[fp.name] = created_fp.id;
    created++;
  }

  return { floorPlanIds, created, skipped };
}

/**
 * T2 phase 2 (E3): puts every table that has no area into the area named after its floor plan,
 * else a "Tables" area per branch, making those areas if needed. Idempotent: it only fills an
 * empty area_id, and the areas are found by (branch, name).
 */
async function assignTableAreas(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    INSERT INTO "areas" ("id", "org_id", "branch_id", "name", "kind", "sort_order", "is_active", "created_at", "updated_at")
    SELECT 'area_fp_' || fp."id", fp."org_id", fp."branch_id", fp."name", 'TABLES', 0, true, NOW(), NOW()
      FROM "floor_plans" fp
     WHERE EXISTS (SELECT 1 FROM "tables" t WHERE t."floor_plan_id" = fp."id" AND t."area_id" IS NULL)
    ON CONFLICT ("branch_id", "name") DO NOTHING`);
  await prisma.$executeRawUnsafe(`
    INSERT INTO "areas" ("id", "org_id", "branch_id", "name", "kind", "sort_order", "is_active", "created_at", "updated_at")
    SELECT DISTINCT 'area_br_' || t."branch_id", t."org_id", t."branch_id", 'Tables', 'TABLES'::"AreaKind", 99, true, NOW(), NOW()
      FROM "tables" t
     WHERE t."floor_plan_id" IS NULL AND t."area_id" IS NULL
    ON CONFLICT ("branch_id", "name") DO NOTHING`);
  const a = await prisma.$executeRawUnsafe(`
    UPDATE "tables" t SET "area_id" = a."id"
      FROM "floor_plans" fp, "areas" a
     WHERE t."floor_plan_id" = fp."id" AND a."branch_id" = fp."branch_id" AND a."name" = fp."name"
       AND t."area_id" IS NULL`);
  const b = await prisma.$executeRawUnsafe(`
    UPDATE "tables" t SET "area_id" = a."id"
      FROM "areas" a
     WHERE t."floor_plan_id" IS NULL AND a."branch_id" = t."branch_id" AND a."name" = 'Tables'
       AND t."area_id" IS NULL`);
  console.log(`  ✅ Tables put into areas: ${a + b}`);
}

async function seedTables(
  orgId: string,
  branchCode: string,
  floorPlanIds: Record<string, string>,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping tables`);
    return { created: 0, skipped: 0 };
  }

  for (const t of TABLES_SEED) {
    const existing = await prisma.table.findUnique({
      where: { branchId_label: { branchId: branch.id, label: t.label } },
    });
    if (existing) {
      console.log(`  ⏭  Table "${t.label}" already exists — skipped`);
      skipped++;
      continue;
    }

    const fpId = floorPlanIds[t.floorPlanName] ?? null;

    await prisma.table.create({
      data: {
        orgId,
        branchId: branch.id,
        floorPlanId: fpId,
        label: t.label,
        capacity: t.capacity,
        status: t.status,
        metadata: t.metadata ? (t.metadata as any) : undefined,
      },
    });
    console.log(`  ✅ Table "${t.label}" created (${t.floorPlanName}, cap=${t.capacity})`);
    created++;
  }

  return { created, skipped };
}

// ── M6: Menu Catalog Seed ──

const CATEGORIES_SEED = [
  { name: 'Starters', sortOrder: 0 },
  { name: 'Mains', sortOrder: 1 },
  { name: 'Desserts', sortOrder: 2 },
  { name: 'Drinks', sortOrder: 3 },
  { name: 'Sides', sortOrder: 4 },
];

const TAX_CATEGORIES_SEED = [
  { name: 'VAT Standard', rate: 18.0 },
  { name: 'VAT Zero', rate: 0.0 },
];

interface MenuItemSeed {
  name: string;
  categoryName: string;
  taxCategoryName: string;
  price: number;
  itemType: MenuItemType;
  station: PrepStation;
  sortOrder: number;
  description?: string;
  sku?: string;
}

const MENU_ITEMS_SEED: MenuItemSeed[] = [
  // Starters
  {
    name: 'Bruschetta',
    categoryName: 'Starters',
    taxCategoryName: 'VAT Standard',
    price: 22000,
    itemType: MenuItemType.FOOD,
    station: PrepStation.COLD_KITCHEN,
    sortOrder: 0,
    description: 'Toasted bread with tomato and basil',
  },
  {
    name: 'Chicken Wings',
    categoryName: 'Starters',
    taxCategoryName: 'VAT Standard',
    price: 28000,
    itemType: MenuItemType.FOOD,
    station: PrepStation.KITCHEN,
    sortOrder: 1,
    description: 'Crispy wings with hot sauce',
  },
  {
    name: 'Caesar Salad',
    categoryName: 'Starters',
    taxCategoryName: 'VAT Standard',
    price: 26000,
    itemType: MenuItemType.FOOD,
    station: PrepStation.COLD_KITCHEN,
    sortOrder: 2,
    description: 'Romaine lettuce with Caesar dressing',
  },
  {
    name: 'Garlic Bread',
    categoryName: 'Starters',
    taxCategoryName: 'VAT Standard',
    price: 10000,
    itemType: MenuItemType.FOOD,
    station: PrepStation.KITCHEN,
    sortOrder: 3,
  },
  // Mains
  {
    name: 'Grilled Chicken',
    categoryName: 'Mains',
    taxCategoryName: 'VAT Standard',
    price: 42000,
    itemType: MenuItemType.FOOD,
    station: PrepStation.KITCHEN,
    sortOrder: 0,
    description: 'Half grilled chicken with herbs',
  },
  {
    name: 'Beef Burger',
    categoryName: 'Mains',
    taxCategoryName: 'VAT Standard',
    price: 40000,
    itemType: MenuItemType.FOOD,
    station: PrepStation.KITCHEN,
    sortOrder: 1,
    description: 'Angus beef patty with fries',
  },
  {
    name: 'Pasta Alfredo',
    categoryName: 'Mains',
    taxCategoryName: 'VAT Standard',
    price: 36000,
    itemType: MenuItemType.FOOD,
    station: PrepStation.KITCHEN,
    sortOrder: 2,
    description: 'Fettuccine in creamy Alfredo sauce',
  },
  {
    name: 'Grilled Salmon',
    categoryName: 'Mains',
    taxCategoryName: 'VAT Standard',
    price: 48000,
    itemType: MenuItemType.FOOD,
    station: PrepStation.KITCHEN,
    sortOrder: 3,
    description: 'Atlantic salmon with lemon butter',
  },
  {
    name: 'Margherita Pizza',
    categoryName: 'Mains',
    taxCategoryName: 'VAT Standard',
    price: 38000,
    itemType: MenuItemType.FOOD,
    station: PrepStation.KITCHEN,
    sortOrder: 4,
    description: 'Classic tomato, mozzarella, basil',
  },
  // Desserts
  {
    name: 'Cheesecake',
    categoryName: 'Desserts',
    taxCategoryName: 'VAT Standard',
    price: 21000,
    itemType: MenuItemType.FOOD,
    station: PrepStation.DESSERT,
    sortOrder: 0,
    description: 'New York style cheesecake',
  },
  {
    name: 'Chocolate Brownie',
    categoryName: 'Desserts',
    taxCategoryName: 'VAT Standard',
    price: 24000,
    itemType: MenuItemType.FOOD,
    station: PrepStation.DESSERT,
    sortOrder: 1,
    description: 'Warm brownie with vanilla ice cream',
  },
  {
    name: 'Tiramisu',
    categoryName: 'Desserts',
    taxCategoryName: 'VAT Standard',
    price: 22000,
    itemType: MenuItemType.FOOD,
    station: PrepStation.DESSERT,
    sortOrder: 2,
    description: 'Classic Italian coffee dessert',
  },
  // Drinks
  {
    name: 'Cola',
    categoryName: 'Drinks',
    taxCategoryName: 'VAT Zero',
    price: 6000,
    itemType: MenuItemType.DRINK,
    station: PrepStation.BAR,
    sortOrder: 0,
  },
  {
    name: 'Orange Juice',
    categoryName: 'Drinks',
    taxCategoryName: 'VAT Zero',
    price: 14000,
    itemType: MenuItemType.DRINK,
    station: PrepStation.BAR,
    sortOrder: 1,
    description: 'Fresh squeezed orange juice',
  },
  {
    name: 'House Cocktail',
    categoryName: 'Drinks',
    taxCategoryName: 'VAT Standard',
    price: 18000,
    itemType: MenuItemType.DRINK,
    station: PrepStation.BAR,
    sortOrder: 2,
    description: 'Signature cocktail of the day',
  },
  {
    name: 'Sparkling Water',
    categoryName: 'Drinks',
    taxCategoryName: 'VAT Zero',
    price: 5000,
    itemType: MenuItemType.DRINK,
    station: PrepStation.BAR,
    sortOrder: 3,
  },
  {
    name: 'Espresso',
    categoryName: 'Drinks',
    taxCategoryName: 'VAT Zero',
    price: 9000,
    itemType: MenuItemType.DRINK,
    station: PrepStation.BAR,
    sortOrder: 4,
  },
  {
    name: 'Craft Beer',
    categoryName: 'Drinks',
    taxCategoryName: 'VAT Standard',
    price: 15000,
    itemType: MenuItemType.DRINK,
    station: PrepStation.BAR,
    sortOrder: 5,
    description: 'Rotating local craft beer',
  },
  // Sides
  {
    name: 'French Fries',
    categoryName: 'Sides',
    taxCategoryName: 'VAT Standard',
    price: 12000,
    itemType: MenuItemType.FOOD,
    station: PrepStation.KITCHEN,
    sortOrder: 0,
  },
  {
    name: 'Side Salad',
    categoryName: 'Sides',
    taxCategoryName: 'VAT Standard',
    price: 15000,
    itemType: MenuItemType.FOOD,
    station: PrepStation.COLD_KITCHEN,
    sortOrder: 1,
    description: 'Mixed greens with vinaigrette',
  },
];

async function seedCategories(
  orgId: string,
  branchCode: string,
): Promise<{ categoryIds: Record<string, string>; created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;
  const categoryIds: Record<string, string> = {};

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping categories`);
    return { categoryIds, created: 0, skipped: 0 };
  }

  for (const cat of CATEGORIES_SEED) {
    const existing = await prisma.category.findUnique({
      where: { branchId_name: { branchId: branch.id, name: cat.name } },
    });
    if (existing) {
      console.log(`  ⏭  Category "${cat.name}" already exists — skipped`);
      categoryIds[cat.name] = existing.id;
      skipped++;
      continue;
    }

    const created_cat = await prisma.category.create({
      data: {
        orgId,
        branchId: branch.id,
        name: cat.name,
        sortOrder: cat.sortOrder,
      },
    });
    console.log(`  ✅ Category "${cat.name}" created`);
    categoryIds[cat.name] = created_cat.id;
    created++;
  }

  return { categoryIds, created, skipped };
}

async function seedTaxCategories(
  orgId: string,
  branchCode: string,
): Promise<{ taxCategoryIds: Record<string, string>; created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;
  const taxCategoryIds: Record<string, string> = {};

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping tax categories`);
    return { taxCategoryIds, created: 0, skipped: 0 };
  }

  for (const tc of TAX_CATEGORIES_SEED) {
    const existing = await prisma.taxCategory.findUnique({
      where: { branchId_name: { branchId: branch.id, name: tc.name } },
    });
    if (existing) {
      console.log(`  ⏭  TaxCategory "${tc.name}" already exists — skipped`);
      taxCategoryIds[tc.name] = existing.id;
      skipped++;
      continue;
    }

    const created_tc = await prisma.taxCategory.create({
      data: {
        orgId,
        branchId: branch.id,
        name: tc.name,
        rate: tc.rate,
      },
    });
    console.log(`  ✅ TaxCategory "${tc.name}" (${tc.rate}%) created`);
    taxCategoryIds[tc.name] = created_tc.id;
    created++;
  }

  return { taxCategoryIds, created, skipped };
}

async function seedMenuItems(
  orgId: string,
  branchCode: string,
  categoryIds: Record<string, string>,
  taxCategoryIds: Record<string, string>,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping menu items`);
    return { created: 0, skipped: 0 };
  }

  for (const item of MENU_ITEMS_SEED) {
    const catId = categoryIds[item.categoryName];
    if (!catId) {
      console.log(`  ⚠️  Category "${item.categoryName}" not found — skipping item "${item.name}"`);
      continue;
    }

    const existing = await prisma.menuItem.findUnique({
      where: { categoryId_name: { categoryId: catId, name: item.name } },
    });
    if (existing) {
      await prisma.menuItem.update({
        where: { id: existing.id },
        data: {
          taxCategoryId: taxCategoryIds[item.taxCategoryName] ?? null,
          sku: item.sku ?? existing.sku,
          description: item.description ?? existing.description,
          price: item.price,
          itemType: item.itemType,
          station: item.station,
          sortOrder: item.sortOrder,
          isActive: true,
        },
      });
      console.log(`  ✅ MenuItem "${item.name}" price/config updated to UGX ${item.price}`);
      skipped++;
      continue;
    }

    const tcId = taxCategoryIds[item.taxCategoryName] ?? null;

    await prisma.menuItem.create({
      data: {
        orgId,
        branchId: branch.id,
        categoryId: catId,
        taxCategoryId: tcId,
        name: item.name,
        sku: item.sku ?? null,
        description: item.description ?? null,
        price: item.price,
        itemType: item.itemType,
        station: item.station,
        sortOrder: item.sortOrder,
      },
    });
    console.log(`  ✅ MenuItem "${item.name}" (${item.categoryName}, UGX ${item.price}) created`);
    created++;
  }

  return { created, skipped };
}

// ── M6.1: Browse Groups, Subgroups, Servings ──

interface BrowseGroupSeed {
  name: string;
  section: MenuSection;
  internalKey?: string;
  sortOrder: number;
}

const BROWSE_GROUPS_SEED: BrowseGroupSeed[] = [
  { name: 'Starters', section: MenuSection.FOOD, internalKey: 'starters', sortOrder: 0 },
  { name: 'Mains', section: MenuSection.FOOD, internalKey: 'mains', sortOrder: 1 },
  { name: 'Desserts', section: MenuSection.FOOD, internalKey: 'desserts', sortOrder: 2 },
  { name: 'Sides', section: MenuSection.FOOD, internalKey: 'sides', sortOrder: 3 },
  { name: 'Cocktails', section: MenuSection.DRINKS, internalKey: 'cocktails', sortOrder: 0 },
  { name: 'Beer', section: MenuSection.DRINKS, internalKey: 'beer', sortOrder: 1 },
  { name: 'Soft Drinks', section: MenuSection.DRINKS, internalKey: 'soft-drinks', sortOrder: 2 },
  {
    name: 'Hot Beverages',
    section: MenuSection.DRINKS,
    internalKey: 'hot-beverages',
    sortOrder: 3,
  },
];

interface BrowseSubgroupSeed {
  name: string;
  groupName: string;
  internalKey?: string;
  sortOrder: number;
}

const BROWSE_SUBGROUPS_SEED: BrowseSubgroupSeed[] = [
  { name: 'Cold Starters', groupName: 'Starters', internalKey: 'cold-starters', sortOrder: 0 },
  { name: 'Hot Starters', groupName: 'Starters', internalKey: 'hot-starters', sortOrder: 1 },
  { name: 'Grills', groupName: 'Mains', internalKey: 'grills', sortOrder: 0 },
  { name: 'Pasta', groupName: 'Mains', internalKey: 'pasta', sortOrder: 1 },
  { name: 'Pizza', groupName: 'Mains', internalKey: 'pizza', sortOrder: 2 },
];

// Map menu item names to browse group names for assignment
const ITEM_BROWSE_MAP: Record<string, { groupName: string; subgroupName?: string }> = {
  Bruschetta: { groupName: 'Starters', subgroupName: 'Cold Starters' },
  'Caesar Salad': { groupName: 'Starters', subgroupName: 'Cold Starters' },
  'Chicken Wings': { groupName: 'Starters', subgroupName: 'Hot Starters' },
  'Garlic Bread': { groupName: 'Starters', subgroupName: 'Hot Starters' },
  'Grilled Chicken': { groupName: 'Mains', subgroupName: 'Grills' },
  'Grilled Salmon': { groupName: 'Mains', subgroupName: 'Grills' },
  'Pasta Alfredo': { groupName: 'Mains', subgroupName: 'Pasta' },
  'Margherita Pizza': { groupName: 'Mains', subgroupName: 'Pizza' },
  'Beef Burger': { groupName: 'Mains' },
  Cheesecake: { groupName: 'Desserts' },
  'Chocolate Brownie': { groupName: 'Desserts' },
  Tiramisu: { groupName: 'Desserts' },
  'French Fries': { groupName: 'Sides' },
  'Side Salad': { groupName: 'Sides' },
  'House Cocktail': { groupName: 'Cocktails' },
  'Craft Beer': { groupName: 'Beer' },
  Cola: { groupName: 'Soft Drinks' },
  'Orange Juice': { groupName: 'Soft Drinks' },
  'Sparkling Water': { groupName: 'Soft Drinks' },
  Espresso: { groupName: 'Hot Beverages' },
};

// Serving formats for select items
interface ServingSeed {
  itemName: string;
  format: ServingFormat;
  label?: string;
  price: number;
  volumeText?: string;
  isDefault: boolean;
  sortOrder: number;
}

const SERVINGS_SEED: ServingSeed[] = [
  {
    itemName: 'House Cocktail',
    format: ServingFormat.GLASS,
    price: 18000,
    isDefault: true,
    sortOrder: 0,
  },
  {
    itemName: 'House Cocktail',
    format: ServingFormat.JUG,
    label: 'Large Jug',
    price: 54000,
    isDefault: false,
    sortOrder: 1,
  },
  { itemName: 'Craft Beer', format: ServingFormat.PINT, price: 15000, isDefault: true, sortOrder: 0 },
  {
    itemName: 'Craft Beer',
    format: ServingFormat.HALF_PINT,
    price: 8500,
    isDefault: false,
    sortOrder: 1,
  },
  { itemName: 'Cola', format: ServingFormat.GLASS, price: 6000, isDefault: true, sortOrder: 0 },
  {
    itemName: 'Cola',
    format: ServingFormat.BOTTLE,
    label: '500ml',
    price: 8500,
    volumeText: '500ml',
    isDefault: false,
    sortOrder: 1,
  },
  {
    itemName: 'Orange Juice',
    format: ServingFormat.GLASS,
    price: 14000,
    isDefault: true,
    sortOrder: 0,
  },
  {
    itemName: 'Orange Juice',
    format: ServingFormat.JUG,
    label: '1L Jug',
    price: 40000,
    volumeText: '1L',
    isDefault: false,
    sortOrder: 1,
  },
  { itemName: 'Espresso', format: ServingFormat.SINGLE, price: 9000, isDefault: true, sortOrder: 0 },
  {
    itemName: 'Espresso',
    format: ServingFormat.DOUBLE,
    price: 12000,
    isDefault: false,
    sortOrder: 1,
  },
  {
    itemName: 'Sparkling Water',
    format: ServingFormat.BOTTLE,
    label: '330ml',
    price: 5000,
    volumeText: '330ml',
    isDefault: true,
    sortOrder: 0,
  },
  {
    itemName: 'Sparkling Water',
    format: ServingFormat.BOTTLE,
    label: '750ml',
    price: 9000,
    volumeText: '750ml',
    isDefault: false,
    sortOrder: 1,
  },
];

async function seedBrowseGroups(
  orgId: string,
  branchCode: string,
): Promise<{ groupIds: Record<string, string>; created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;
  const groupIds: Record<string, string> = {};

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping browse groups`);
    return { groupIds, created: 0, skipped: 0 };
  }

  for (const bg of BROWSE_GROUPS_SEED) {
    const existing = await prisma.menuBrowseGroup.findUnique({
      where: { branchId_name: { branchId: branch.id, name: bg.name } },
    });
    if (existing) {
      console.log(`  ⏭  BrowseGroup "${bg.name}" already exists — skipped`);
      groupIds[bg.name] = existing.id;
      skipped++;
      continue;
    }

    const group = await prisma.menuBrowseGroup.create({
      data: {
        orgId,
        branchId: branch.id,
        section: bg.section,
        name: bg.name,
        internalKey: bg.internalKey ?? null,
        sortOrder: bg.sortOrder,
      },
    });
    console.log(`  ✅ BrowseGroup "${bg.name}" (${bg.section}) created`);
    groupIds[bg.name] = group.id;
    created++;
  }

  return { groupIds, created, skipped };
}

async function seedBrowseSubgroups(
  groupIds: Record<string, string>,
): Promise<{ subgroupIds: Record<string, string>; created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;
  const subgroupIds: Record<string, string> = {};

  for (const sg of BROWSE_SUBGROUPS_SEED) {
    const groupId = groupIds[sg.groupName];
    if (!groupId) {
      console.log(`  ⚠️  BrowseGroup "${sg.groupName}" not found — skipping subgroup "${sg.name}"`);
      continue;
    }

    const existing = await prisma.menuBrowseSubgroup.findUnique({
      where: { groupId_name: { groupId, name: sg.name } },
    });
    if (existing) {
      console.log(`  ⏭  BrowseSubgroup "${sg.name}" already exists — skipped`);
      subgroupIds[sg.name] = existing.id;
      skipped++;
      continue;
    }

    const subgroup = await prisma.menuBrowseSubgroup.create({
      data: {
        groupId,
        name: sg.name,
        internalKey: sg.internalKey ?? null,
        sortOrder: sg.sortOrder,
      },
    });
    console.log(`  ✅ BrowseSubgroup "${sg.name}" (→ ${sg.groupName}) created`);
    subgroupIds[sg.name] = subgroup.id;
    created++;
  }

  return { subgroupIds, created, skipped };
}

async function seedBrowseAssignments(
  orgId: string,
  branchCode: string,
  groupIds: Record<string, string>,
  subgroupIds: Record<string, string>,
): Promise<{ updated: number; skipped: number }> {
  let updated = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) return { updated: 0, skipped: 0 };

  for (const [itemName, mapping] of Object.entries(ITEM_BROWSE_MAP)) {
    const groupId = groupIds[mapping.groupName] ?? null;
    const subgroupId = mapping.subgroupName ? (subgroupIds[mapping.subgroupName] ?? null) : null;

    if (!groupId) {
      console.log(`  ⚠️  BrowseGroup "${mapping.groupName}" not found — skipping "${itemName}"`);
      continue;
    }

    const item = await prisma.menuItem.findFirst({
      where: { branchId: branch.id, name: itemName },
    });
    if (!item) {
      console.log(`  ⚠️  MenuItem "${itemName}" not found — skipping browse assignment`);
      continue;
    }

    if (item.browseGroupId === groupId && item.browseSubgroupId === subgroupId) {
      skipped++;
      continue;
    }

    await prisma.menuItem.update({
      where: { id: item.id },
      data: { browseGroupId: groupId, browseSubgroupId: subgroupId },
    });
    console.log(
      `  ✅ "${itemName}" → group="${mapping.groupName}"${mapping.subgroupName ? ` / sub="${mapping.subgroupName}"` : ''}`,
    );
    updated++;
  }

  return { updated, skipped };
}

async function seedMenuItemServings(
  orgId: string,
  branchCode: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping servings`);
    return { created: 0, skipped: 0 };
  }

  for (const s of SERVINGS_SEED) {
    const item = await prisma.menuItem.findFirst({
      where: { branchId: branch.id, name: s.itemName },
    });
    if (!item) {
      console.log(`  ⚠️  MenuItem "${s.itemName}" not found — skipping serving`);
      continue;
    }

    const existing = await prisma.menuItemServing.findFirst({
      where: { menuItemId: item.id, format: s.format, label: s.label ?? null },
    });
    if (existing) {
      await prisma.menuItemServing.update({
        where: { id: existing.id },
        data: {
          price: s.price,
          label: s.label ?? null,
          volumeText: s.volumeText ?? null,
          isDefault: s.isDefault,
          sortOrder: s.sortOrder,
          isActive: true,
        },
      });
      console.log(
        `  ✅ Serving "${s.itemName}" ${s.format}${s.label ? ` (${s.label})` : ''} price/config updated to UGX ${s.price}`,
      );
      skipped++;
      continue;
    }

    await prisma.menuItemServing.create({
      data: {
        menuItemId: item.id,
        format: s.format,
        label: s.label ?? null,
        price: s.price,
        volumeText: s.volumeText ?? null,
        isDefault: s.isDefault,
        sortOrder: s.sortOrder,
      },
    });
    console.log(
      `  ✅ Serving "${s.itemName}" ${s.format}${s.label ? ` (${s.label})` : ''} at UGX ${s.price}`,
    );
    created++;
  }

  return { created, skipped };
}

// ── M7: Modifier Groups + Options ──

interface ModifierGroupSeed {
  name: string;
  min: number;
  max: number;
  required: boolean;
  sortOrder: number;
}

const MODIFIER_GROUPS_SEED: ModifierGroupSeed[] = [
  { name: 'Size', min: 1, max: 1, required: true, sortOrder: 0 },
  { name: 'Cooking Temp', min: 1, max: 1, required: true, sortOrder: 1 },
  { name: 'Extra Toppings', min: 0, max: 5, required: false, sortOrder: 2 },
  { name: 'Drink Extras', min: 0, max: 3, required: false, sortOrder: 3 },
];

interface ModifierOptionSeed {
  groupName: string;
  name: string;
  priceDelta: string;
  sortOrder: number;
}

const MODIFIER_OPTIONS_SEED: ModifierOptionSeed[] = [
  // Size
  { groupName: 'Size', name: 'Small', priceDelta: '0.00', sortOrder: 0 },
  { groupName: 'Size', name: 'Medium', priceDelta: '2500.00', sortOrder: 1 },
  { groupName: 'Size', name: 'Large', priceDelta: '5000.00', sortOrder: 2 },
  // Cooking Temp
  { groupName: 'Cooking Temp', name: 'Rare', priceDelta: '0.00', sortOrder: 0 },
  { groupName: 'Cooking Temp', name: 'Medium Rare', priceDelta: '0.00', sortOrder: 1 },
  { groupName: 'Cooking Temp', name: 'Medium', priceDelta: '0.00', sortOrder: 2 },
  { groupName: 'Cooking Temp', name: 'Well Done', priceDelta: '0.00', sortOrder: 3 },
  // Extra Toppings
  { groupName: 'Extra Toppings', name: 'Extra Cheese', priceDelta: '3000.00', sortOrder: 0 },
  { groupName: 'Extra Toppings', name: 'Mushrooms', priceDelta: '2500.00', sortOrder: 1 },
  { groupName: 'Extra Toppings', name: 'Pepperoni', priceDelta: '4000.00', sortOrder: 2 },
  { groupName: 'Extra Toppings', name: 'Olives', priceDelta: '2000.00', sortOrder: 3 },
  // Drink Extras
  { groupName: 'Drink Extras', name: 'Extra Shot', priceDelta: '2500.00', sortOrder: 0 },
  { groupName: 'Drink Extras', name: 'Whipped Cream', priceDelta: '1500.00', sortOrder: 1 },
  { groupName: 'Drink Extras', name: 'Oat Milk', priceDelta: '2000.00', sortOrder: 2 },
];

// Map: itemName → array of modifier group names
const ITEM_MODIFIER_ASSIGNMENTS: Record<string, string[]> = {
  'Beef Burger': ['Size', 'Cooking Temp', 'Extra Toppings'],
  'Grilled Chicken': ['Size'],
  'Margherita Pizza': ['Size', 'Extra Toppings'],
  Cola: ['Size'],
  'Orange Juice': ['Size'],
  Espresso: ['Drink Extras'],
  'House Cocktail': ['Drink Extras'],
};

async function seedModifierGroups(
  orgId: string,
  branchCode: string,
): Promise<{ groupIds: Record<string, string>; created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;
  const groupIds: Record<string, string> = {};

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping modifier groups`);
    return { groupIds, created: 0, skipped: 0 };
  }

  for (const g of MODIFIER_GROUPS_SEED) {
    const existing = await prisma.modifierGroup.findUnique({
      where: { branchId_name: { branchId: branch.id, name: g.name } },
    });
    if (existing) {
      console.log(`  ⏭  ModifierGroup "${g.name}" already exists — skipped`);
      groupIds[g.name] = existing.id;
      skipped++;
      continue;
    }

    const created_g = await prisma.modifierGroup.create({
      data: {
        orgId,
        branchId: branch.id,
        name: g.name,
        min: g.min,
        max: g.max,
        required: g.required,
        sortOrder: g.sortOrder,
      },
    });
    console.log(`  ✅ ModifierGroup "${g.name}" created`);
    groupIds[g.name] = created_g.id;
    created++;
  }

  return { groupIds, created, skipped };
}

async function seedModifierOptions(
  groupIds: Record<string, string>,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  for (const o of MODIFIER_OPTIONS_SEED) {
    const groupId = groupIds[o.groupName];
    if (!groupId) {
      console.log(`  ⚠️  ModifierGroup "${o.groupName}" not found — skipping option "${o.name}"`);
      continue;
    }

    const existing = await prisma.modifierOption.findUnique({
      where: { groupId_name: { groupId, name: o.name } },
    });
    if (existing) {
      await prisma.modifierOption.update({
        where: { id: existing.id },
        data: {
          priceDelta: o.priceDelta,
          sortOrder: o.sortOrder,
          isActive: true,
        },
      });
      console.log(`  ✅ ModifierOption "${o.groupName} → ${o.name}" delta updated to UGX ${o.priceDelta}`);
      skipped++;
      continue;
    }

    await prisma.modifierOption.create({
      data: {
        groupId,
        name: o.name,
        priceDelta: o.priceDelta,
        sortOrder: o.sortOrder,
      },
    });
    console.log(`  ✅ ModifierOption "${o.groupName} → ${o.name}" (UGX ${o.priceDelta}) created`);
    created++;
  }

  return { created, skipped };
}

async function seedItemModifierAssignments(
  orgId: string,
  branchCode: string,
  groupIds: Record<string, string>,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) return { created: 0, skipped: 0 };

  for (const [itemName, groupNames] of Object.entries(ITEM_MODIFIER_ASSIGNMENTS)) {
    const item = await prisma.menuItem.findFirst({
      where: { branchId: branch.id, name: itemName },
    });
    if (!item) {
      console.log(`  ⚠️  MenuItem "${itemName}" not found — skipping modifier assignment`);
      continue;
    }

    for (let i = 0; i < groupNames.length; i++) {
      const groupId = groupIds[groupNames[i]];
      if (!groupId) {
        console.log(`  ⚠️  ModifierGroup "${groupNames[i]}" not found — skipping`);
        continue;
      }

      const existing = await prisma.menuItemOnGroup.findUnique({
        where: { itemId_groupId: { itemId: item.id, groupId } },
      });
      if (existing) {
        console.log(`  ⏭  "${itemName}" ↔ "${groupNames[i]}" already assigned — skipped`);
        skipped++;
        continue;
      }

      await prisma.menuItemOnGroup.create({
        data: { itemId: item.id, groupId, sortOrder: i },
      });
      console.log(`  ✅ "${itemName}" ↔ "${groupNames[i]}" assigned (sort=${i})`);
      created++;
    }
  }

  return { created, skipped };
}

// ── M8: Inventory Items + Recipe Ingredients ──

interface InventoryItemSeed {
  name: string;
  unit: string;
  category: string;
  theoreticalUnitCost: string;
  sku?: string;
  reorderLevel?: string;
  reorderQty?: string;
}

const INVENTORY_ITEMS_SEED: InventoryItemSeed[] = [
  {
    name: 'Burger Bun',
    unit: 'pc',
    category: 'Bakery',
    theoreticalUnitCost: '0.500',
    sku: 'INV-001',
    reorderLevel: '100.000',
    reorderQty: '200.000',
  },
  {
    name: 'Beef Patty 200g',
    unit: 'pc',
    category: 'Meat',
    theoreticalUnitCost: '3.500',
    sku: 'INV-002',
    reorderLevel: '50.000',
    reorderQty: '100.000',
  },
  {
    name: 'Iceberg Lettuce',
    unit: 'leaf',
    category: 'Produce',
    theoreticalUnitCost: '0.100',
    reorderLevel: '80.000',
    reorderQty: '200.000',
  },
  {
    name: 'Tomato Slice',
    unit: 'slice',
    category: 'Produce',
    theoreticalUnitCost: '0.080',
    reorderLevel: '60.000',
    reorderQty: '150.000',
  },
  {
    name: 'Burger Sauce',
    unit: 'ml',
    category: 'Condiments',
    theoreticalUnitCost: '0.010',
    reorderLevel: '500.000',
    reorderQty: '2000.000',
  },
  {
    name: 'Chicken Breast 250g',
    unit: 'pc',
    category: 'Meat',
    theoreticalUnitCost: '4.000',
    sku: 'INV-003',
    reorderLevel: '30.000',
    reorderQty: '60.000',
  },
  {
    name: 'Cooking Oil',
    unit: 'ml',
    category: 'Oils',
    theoreticalUnitCost: '0.005',
    reorderLevel: '2000.000',
    reorderQty: '5000.000',
  },
  {
    name: 'Herb Seasoning',
    unit: 'g',
    category: 'Spices',
    theoreticalUnitCost: '0.030',
    reorderLevel: '200.000',
    reorderQty: '500.000',
  },
  {
    name: 'Espresso Beans',
    unit: 'g',
    category: 'Coffee',
    theoreticalUnitCost: '0.040',
    sku: 'INV-004',
    reorderLevel: '500.000',
    reorderQty: '2000.000',
  },
  {
    name: 'Fresh Milk',
    unit: 'ml',
    category: 'Dairy',
    theoreticalUnitCost: '0.003',
    reorderLevel: '5000.000',
    reorderQty: '10000.000',
  },
  {
    name: 'Base Spirit (Vodka)',
    unit: 'ml',
    category: 'Spirits',
    theoreticalUnitCost: '0.060',
    sku: 'INV-005',
    reorderLevel: '1000.000',
    reorderQty: '3000.000',
  },
  {
    name: 'Cocktail Mixer',
    unit: 'ml',
    category: 'Beverages',
    theoreticalUnitCost: '0.015',
    reorderLevel: '2000.000',
    reorderQty: '5000.000',
  },
  {
    name: 'Cocktail Garnish',
    unit: 'pc',
    category: 'Garnish',
    theoreticalUnitCost: '0.200',
    reorderLevel: '30.000',
    reorderQty: '100.000',
  },
  {
    name: 'Pizza Dough Ball',
    unit: 'pc',
    category: 'Bakery',
    theoreticalUnitCost: '0.800',
    reorderLevel: '20.000',
    reorderQty: '50.000',
  },
  {
    name: 'Mozzarella Cheese',
    unit: 'g',
    category: 'Dairy',
    theoreticalUnitCost: '0.012',
    reorderLevel: '1000.000',
    reorderQty: '3000.000',
  },
  {
    name: 'Tomato Sauce',
    unit: 'ml',
    category: 'Condiments',
    theoreticalUnitCost: '0.008',
    reorderLevel: '1000.000',
    reorderQty: '3000.000',
  },
  {
    name: 'Fresh Basil',
    unit: 'leaf',
    category: 'Produce',
    theoreticalUnitCost: '0.050',
    reorderLevel: '40.000',
    reorderQty: '100.000',
  },
  {
    name: 'Fettuccine Pasta',
    unit: 'g',
    category: 'Pasta',
    theoreticalUnitCost: '0.006',
    reorderLevel: '2000.000',
    reorderQty: '5000.000',
  },
  {
    name: 'Alfredo Cream Sauce',
    unit: 'ml',
    category: 'Sauces',
    theoreticalUnitCost: '0.020',
    reorderLevel: '1000.000',
    reorderQty: '3000.000',
  },
  {
    name: 'Parmesan Cheese',
    unit: 'g',
    category: 'Dairy',
    theoreticalUnitCost: '0.025',
    reorderLevel: '500.000',
    reorderQty: '1000.000',
  },
  {
    name: 'Cheese Slice',
    unit: 'slice',
    category: 'Dairy',
    theoreticalUnitCost: '0.300',
    reorderLevel: '50.000',
    reorderQty: '100.000',
  },
  {
    name: 'Atlantic Salmon Fillet',
    unit: 'pc',
    category: 'Seafood',
    theoreticalUnitCost: '7.000',
    sku: 'INV-006',
    reorderLevel: '10.000',
    reorderQty: '20.000',
  },
  {
    name: 'Lemon',
    unit: 'pc',
    category: 'Produce',
    theoreticalUnitCost: '0.150',
    reorderLevel: '30.000',
    reorderQty: '60.000',
  },
  {
    name: 'Butter',
    unit: 'g',
    category: 'Dairy',
    theoreticalUnitCost: '0.008',
    reorderLevel: '500.000',
    reorderQty: '1000.000',
  },
];

interface RecipeSeed {
  menuItemName: string;
  ingredients: {
    inventoryItemName: string;
    qtyPerUnit: string;
    wastePct: string;
    unit: string;
    notes?: string;
    modifierOptionName?: string;
    modifierGroupName?: string;
  }[];
}

const RECIPES_SEED: RecipeSeed[] = [
  {
    menuItemName: 'Beef Burger',
    ingredients: [
      { inventoryItemName: 'Burger Bun', qtyPerUnit: '1.000', wastePct: '2.00', unit: 'pc' },
      { inventoryItemName: 'Beef Patty 200g', qtyPerUnit: '1.000', wastePct: '5.00', unit: 'pc' },
      {
        inventoryItemName: 'Iceberg Lettuce',
        qtyPerUnit: '2.000',
        wastePct: '10.00',
        unit: 'leaf',
      },
      { inventoryItemName: 'Tomato Slice', qtyPerUnit: '2.000', wastePct: '5.00', unit: 'slice' },
      { inventoryItemName: 'Burger Sauce', qtyPerUnit: '15.000', wastePct: '3.00', unit: 'ml' },
    ],
  },
  {
    menuItemName: 'Grilled Chicken',
    ingredients: [
      {
        inventoryItemName: 'Chicken Breast 250g',
        qtyPerUnit: '1.000',
        wastePct: '8.00',
        unit: 'pc',
      },
      { inventoryItemName: 'Cooking Oil', qtyPerUnit: '10.000', wastePct: '5.00', unit: 'ml' },
      { inventoryItemName: 'Herb Seasoning', qtyPerUnit: '5.000', wastePct: '3.00', unit: 'g' },
    ],
  },
  {
    menuItemName: 'Espresso',
    ingredients: [
      {
        inventoryItemName: 'Espresso Beans',
        qtyPerUnit: '18.000',
        wastePct: '5.00',
        unit: 'g',
        notes: 'Single shot dose',
      },
    ],
  },
  {
    menuItemName: 'House Cocktail',
    ingredients: [
      {
        inventoryItemName: 'Base Spirit (Vodka)',
        qtyPerUnit: '45.000',
        wastePct: '2.00',
        unit: 'ml',
      },
      { inventoryItemName: 'Cocktail Mixer', qtyPerUnit: '90.000', wastePct: '3.00', unit: 'ml' },
      { inventoryItemName: 'Cocktail Garnish', qtyPerUnit: '1.000', wastePct: '10.00', unit: 'pc' },
    ],
  },
  {
    menuItemName: 'Margherita Pizza',
    ingredients: [
      { inventoryItemName: 'Pizza Dough Ball', qtyPerUnit: '1.000', wastePct: '3.00', unit: 'pc' },
      {
        inventoryItemName: 'Mozzarella Cheese',
        qtyPerUnit: '120.000',
        wastePct: '5.00',
        unit: 'g',
      },
      { inventoryItemName: 'Tomato Sauce', qtyPerUnit: '80.000', wastePct: '5.00', unit: 'ml' },
      { inventoryItemName: 'Fresh Basil', qtyPerUnit: '4.000', wastePct: '15.00', unit: 'leaf' },
    ],
  },
  {
    menuItemName: 'Pasta Alfredo',
    ingredients: [
      { inventoryItemName: 'Fettuccine Pasta', qtyPerUnit: '180.000', wastePct: '3.00', unit: 'g' },
      {
        inventoryItemName: 'Alfredo Cream Sauce',
        qtyPerUnit: '120.000',
        wastePct: '5.00',
        unit: 'ml',
      },
      { inventoryItemName: 'Parmesan Cheese', qtyPerUnit: '20.000', wastePct: '5.00', unit: 'g' },
    ],
  },
  {
    menuItemName: 'Grilled Salmon',
    ingredients: [
      {
        inventoryItemName: 'Atlantic Salmon Fillet',
        qtyPerUnit: '1.000',
        wastePct: '10.00',
        unit: 'pc',
      },
      { inventoryItemName: 'Lemon', qtyPerUnit: '0.500', wastePct: '5.00', unit: 'pc' },
      { inventoryItemName: 'Butter', qtyPerUnit: '15.000', wastePct: '3.00', unit: 'g' },
      { inventoryItemName: 'Herb Seasoning', qtyPerUnit: '3.000', wastePct: '3.00', unit: 'g' },
    ],
  },
  {
    menuItemName: 'Caesar Salad',
    ingredients: [
      {
        inventoryItemName: 'Iceberg Lettuce',
        qtyPerUnit: '8.000',
        wastePct: '15.00',
        unit: 'leaf',
      },
      { inventoryItemName: 'Parmesan Cheese', qtyPerUnit: '10.000', wastePct: '5.00', unit: 'g' },
    ],
  },
  {
    menuItemName: 'Garlic Bread',
    ingredients: [
      {
        inventoryItemName: 'Burger Bun',
        qtyPerUnit: '1.000',
        wastePct: '2.00',
        unit: 'pc',
        notes: 'Sliced baguette used',
      },
      { inventoryItemName: 'Butter', qtyPerUnit: '10.000', wastePct: '3.00', unit: 'g' },
      { inventoryItemName: 'Herb Seasoning', qtyPerUnit: '2.000', wastePct: '3.00', unit: 'g' },
    ],
  },
  {
    menuItemName: 'Chicken Wings',
    ingredients: [
      {
        inventoryItemName: 'Chicken Breast 250g',
        qtyPerUnit: '1.500',
        wastePct: '10.00',
        unit: 'pc',
        notes: 'Wings portion approx',
      },
      { inventoryItemName: 'Cooking Oil', qtyPerUnit: '30.000', wastePct: '5.00', unit: 'ml' },
      {
        inventoryItemName: 'Burger Sauce',
        qtyPerUnit: '20.000',
        wastePct: '3.00',
        unit: 'ml',
        notes: 'Hot sauce variant',
      },
    ],
  },
];

// Modifier-linked ingredient: Extra Cheese on Beef Burger
const MODIFIER_RECIPE_SEED = [
  {
    menuItemName: 'Beef Burger',
    modifierGroupName: 'Extra Toppings',
    modifierOptionName: 'Extra Cheese',
    inventoryItemName: 'Cheese Slice',
    qtyPerUnit: '1.000',
    wastePct: '2.00',
    unit: 'slice',
    notes: 'Modifier: extra cheese slice',
  },
  {
    menuItemName: 'Margherita Pizza',
    modifierGroupName: 'Extra Toppings',
    modifierOptionName: 'Extra Cheese',
    inventoryItemName: 'Mozzarella Cheese',
    qtyPerUnit: '50.000',
    wastePct: '5.00',
    unit: 'g',
    notes: 'Modifier: extra mozzarella on pizza',
  },
];

async function seedInventoryItems(
  orgId: string,
  branchCode: string,
): Promise<{ itemIds: Record<string, string>; created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;
  const itemIds: Record<string, string> = {};

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping inventory items`);
    return { itemIds, created: 0, skipped: 0 };
  }

  for (const inv of INVENTORY_ITEMS_SEED) {
    const existing = await prisma.inventoryItem.findUnique({
      where: { branchId_name: { branchId: branch.id, name: inv.name } },
    });
    if (existing) {
      console.log(`  ⏭  InventoryItem "${inv.name}" already exists — skipped`);
      itemIds[inv.name] = existing.id;
      skipped++;
      continue;
    }

    const item = await prisma.inventoryItem.create({
      data: {
        orgId,
        branchId: branch.id,
        sku: inv.sku ?? null,
        name: inv.name,
        unit: inv.unit,
        category: inv.category,
        theoreticalUnitCost: inv.theoreticalUnitCost,
        reorderLevel: inv.reorderLevel ?? '0.000',
        reorderQty: inv.reorderQty ?? '0.000',
      },
    });
    console.log(
      `  ✅ InventoryItem "${inv.name}" ($${inv.theoreticalUnitCost}/${inv.unit}) created`,
    );
    itemIds[inv.name] = item.id;
    created++;
  }

  return { itemIds, created, skipped };
}

async function seedRecipes(
  orgId: string,
  branchCode: string,
  inventoryItemIds: Record<string, string>,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping recipes`);
    return { created: 0, skipped: 0 };
  }

  for (const recipe of RECIPES_SEED) {
    const menuItem = await prisma.menuItem.findFirst({
      where: { branchId: branch.id, name: recipe.menuItemName },
    });
    if (!menuItem) {
      console.log(`  ⚠️  MenuItem "${recipe.menuItemName}" not found — skipping recipe`);
      continue;
    }

    // Check if recipe already exists (idempotent)
    const existingCount = await prisma.recipeIngredient.count({
      where: { menuItemId: menuItem.id, branchId: branch.id, modifierOptionId: null },
    });
    if (existingCount > 0) {
      console.log(
        `  ⏭  Recipe for "${recipe.menuItemName}" already exists (${existingCount} rows) — skipped`,
      );
      skipped++;
      continue;
    }

    for (const ing of recipe.ingredients) {
      const invItemId = inventoryItemIds[ing.inventoryItemName];
      if (!invItemId) {
        console.log(
          `  ⚠️  InventoryItem "${ing.inventoryItemName}" not found — skipping ingredient`,
        );
        continue;
      }

      await prisma.recipeIngredient.create({
        data: {
          orgId,
          branchId: branch.id,
          menuItemId: menuItem.id,
          inventoryItemId: invItemId,
          qtyPerUnit: ing.qtyPerUnit,
          wastePct: ing.wastePct,
          unit: ing.unit,
          notes: ing.notes ?? null,
        },
      });
    }
    console.log(
      `  ✅ Recipe for "${recipe.menuItemName}" created (${recipe.ingredients.length} ingredients)`,
    );
    created++;
  }

  // Seed modifier-linked recipe rows
  for (const modRecipe of MODIFIER_RECIPE_SEED) {
    const menuItem = await prisma.menuItem.findFirst({
      where: { branchId: branch.id, name: modRecipe.menuItemName },
    });
    if (!menuItem) continue;

    const invItemId = inventoryItemIds[modRecipe.inventoryItemName];
    if (!invItemId) continue;

    // Find modifier option
    const modGroup = await prisma.modifierGroup.findUnique({
      where: { branchId_name: { branchId: branch.id, name: modRecipe.modifierGroupName } },
    });
    if (!modGroup) continue;

    const modOption = await prisma.modifierOption.findUnique({
      where: { groupId_name: { groupId: modGroup.id, name: modRecipe.modifierOptionName } },
    });
    if (!modOption) continue;

    // Check if already exists (idempotent)
    const existing = await prisma.recipeIngredient.findFirst({
      where: {
        menuItemId: menuItem.id,
        branchId: branch.id,
        modifierOptionId: modOption.id,
        inventoryItemId: invItemId,
      },
    });
    if (existing) {
      console.log(
        `  ⏭  Modifier recipe "${modRecipe.menuItemName} → ${modRecipe.modifierOptionName}" already exists — skipped`,
      );
      skipped++;
      continue;
    }

    await prisma.recipeIngredient.create({
      data: {
        orgId,
        branchId: branch.id,
        menuItemId: menuItem.id,
        inventoryItemId: invItemId,
        modifierOptionId: modOption.id,
        qtyPerUnit: modRecipe.qtyPerUnit,
        wastePct: modRecipe.wastePct,
        unit: modRecipe.unit,
        notes: modRecipe.notes,
      },
    });
    console.log(
      `  ✅ Modifier recipe "${modRecipe.menuItemName} → ${modRecipe.modifierOptionName}" created`,
    );
    created++;
  }

  return { created, skipped };
}

// ── M9: Stock Batches Seed ──

interface StockBatchSeed {
  inventoryItemName: string;
  batchNumber: string;
  receivedQty: string;
  unitCost: string;
  expiryDate?: string;
  receivedAt: string;
}

// Multiple batches for some items to demonstrate FIFO ordering
const STOCK_BATCHES_SEED: StockBatchSeed[] = [
  // Chicken Breast: 3 batches (FIFO demo)
  {
    inventoryItemName: 'Chicken Breast 250g',
    batchNumber: 'CB-2025-001',
    receivedQty: '20.000',
    unitCost: '3.800',
    receivedAt: '2025-03-01T08:00:00Z',
    expiryDate: '2025-03-08T00:00:00Z',
  },
  {
    inventoryItemName: 'Chicken Breast 250g',
    batchNumber: 'CB-2025-002',
    receivedQty: '25.000',
    unitCost: '4.000',
    receivedAt: '2025-03-05T08:00:00Z',
    expiryDate: '2025-03-12T00:00:00Z',
  },
  {
    inventoryItemName: 'Chicken Breast 250g',
    batchNumber: 'CB-2025-003',
    receivedQty: '15.000',
    unitCost: '4.200',
    receivedAt: '2025-03-10T08:00:00Z',
    expiryDate: '2025-03-17T00:00:00Z',
  },
  // Fresh Milk: 3 batches (FIFO demo)
  {
    inventoryItemName: 'Fresh Milk',
    batchNumber: 'FM-2025-001',
    receivedQty: '5000.000',
    unitCost: '0.003',
    receivedAt: '2025-03-01T06:00:00Z',
    expiryDate: '2025-03-05T00:00:00Z',
  },
  {
    inventoryItemName: 'Fresh Milk',
    batchNumber: 'FM-2025-002',
    receivedQty: '5000.000',
    unitCost: '0.003',
    receivedAt: '2025-03-03T06:00:00Z',
    expiryDate: '2025-03-07T00:00:00Z',
  },
  {
    inventoryItemName: 'Fresh Milk',
    batchNumber: 'FM-2025-003',
    receivedQty: '8000.000',
    unitCost: '0.004',
    receivedAt: '2025-03-08T06:00:00Z',
    expiryDate: '2025-03-12T00:00:00Z',
  },
  // Base Spirit (Vodka): 2 batches (FIFO demo)
  {
    inventoryItemName: 'Base Spirit (Vodka)',
    batchNumber: 'VS-2025-001',
    receivedQty: '3000.000',
    unitCost: '0.058',
    receivedAt: '2025-02-15T10:00:00Z',
  },
  {
    inventoryItemName: 'Base Spirit (Vodka)',
    batchNumber: 'VS-2025-002',
    receivedQty: '2000.000',
    unitCost: '0.062',
    receivedAt: '2025-03-01T10:00:00Z',
  },
  // Single batches for remaining items
  {
    inventoryItemName: 'Burger Bun',
    batchNumber: 'BB-2025-001',
    receivedQty: '200.000',
    unitCost: '0.480',
    receivedAt: '2025-03-08T07:00:00Z',
    expiryDate: '2025-03-15T00:00:00Z',
  },
  {
    inventoryItemName: 'Beef Patty 200g',
    batchNumber: 'BP-2025-001',
    receivedQty: '80.000',
    unitCost: '3.400',
    receivedAt: '2025-03-06T09:00:00Z',
    expiryDate: '2025-03-20T00:00:00Z',
  },
  {
    inventoryItemName: 'Iceberg Lettuce',
    batchNumber: 'IL-2025-001',
    receivedQty: '150.000',
    unitCost: '0.090',
    receivedAt: '2025-03-09T07:00:00Z',
    expiryDate: '2025-03-14T00:00:00Z',
  },
  {
    inventoryItemName: 'Tomato Slice',
    batchNumber: 'TS-2025-001',
    receivedQty: '120.000',
    unitCost: '0.075',
    receivedAt: '2025-03-09T07:00:00Z',
    expiryDate: '2025-03-14T00:00:00Z',
  },
  {
    inventoryItemName: 'Burger Sauce',
    batchNumber: 'BS-2025-001',
    receivedQty: '3000.000',
    unitCost: '0.009',
    receivedAt: '2025-03-01T10:00:00Z',
  },
  {
    inventoryItemName: 'Cooking Oil',
    batchNumber: 'CO-2025-001',
    receivedQty: '5000.000',
    unitCost: '0.004',
    receivedAt: '2025-03-01T10:00:00Z',
  },
  {
    inventoryItemName: 'Herb Seasoning',
    batchNumber: 'HS-2025-001',
    receivedQty: '500.000',
    unitCost: '0.028',
    receivedAt: '2025-03-01T10:00:00Z',
  },
  {
    inventoryItemName: 'Espresso Beans',
    batchNumber: 'EB-2025-001',
    receivedQty: '2000.000',
    unitCost: '0.038',
    receivedAt: '2025-03-01T10:00:00Z',
  },
  {
    inventoryItemName: 'Cocktail Mixer',
    batchNumber: 'CM-2025-001',
    receivedQty: '5000.000',
    unitCost: '0.014',
    receivedAt: '2025-03-01T10:00:00Z',
  },
  {
    inventoryItemName: 'Cocktail Garnish',
    batchNumber: 'CG-2025-001',
    receivedQty: '80.000',
    unitCost: '0.180',
    receivedAt: '2025-03-05T10:00:00Z',
  },
  {
    inventoryItemName: 'Pizza Dough Ball',
    batchNumber: 'PD-2025-001',
    receivedQty: '40.000',
    unitCost: '0.750',
    receivedAt: '2025-03-08T06:00:00Z',
    expiryDate: '2025-03-11T00:00:00Z',
  },
  {
    inventoryItemName: 'Mozzarella Cheese',
    batchNumber: 'MC-2025-001',
    receivedQty: '3000.000',
    unitCost: '0.011',
    receivedAt: '2025-03-06T07:00:00Z',
    expiryDate: '2025-03-20T00:00:00Z',
  },
  {
    inventoryItemName: 'Tomato Sauce',
    batchNumber: 'TSC-2025-001',
    receivedQty: '5000.000',
    unitCost: '0.007',
    receivedAt: '2025-03-01T10:00:00Z',
  },
  {
    inventoryItemName: 'Fresh Basil',
    batchNumber: 'FB-2025-001',
    receivedQty: '80.000',
    unitCost: '0.045',
    receivedAt: '2025-03-09T07:00:00Z',
    expiryDate: '2025-03-13T00:00:00Z',
  },
  {
    inventoryItemName: 'Fettuccine Pasta',
    batchNumber: 'FP-2025-001',
    receivedQty: '5000.000',
    unitCost: '0.005',
    receivedAt: '2025-03-01T10:00:00Z',
  },
  {
    inventoryItemName: 'Alfredo Cream Sauce',
    batchNumber: 'AS-2025-001',
    receivedQty: '3000.000',
    unitCost: '0.018',
    receivedAt: '2025-03-01T10:00:00Z',
  },
  {
    inventoryItemName: 'Parmesan Cheese',
    batchNumber: 'PC-2025-001',
    receivedQty: '1000.000',
    unitCost: '0.023',
    receivedAt: '2025-03-01T10:00:00Z',
    expiryDate: '2025-06-01T00:00:00Z',
  },
  {
    inventoryItemName: 'Cheese Slice',
    batchNumber: 'CS-2025-001',
    receivedQty: '100.000',
    unitCost: '0.280',
    receivedAt: '2025-03-06T07:00:00Z',
    expiryDate: '2025-04-06T00:00:00Z',
  },
  {
    inventoryItemName: 'Atlantic Salmon Fillet',
    batchNumber: 'SF-2025-001',
    receivedQty: '15.000',
    unitCost: '6.800',
    receivedAt: '2025-03-08T06:00:00Z',
    expiryDate: '2025-03-12T00:00:00Z',
  },
  {
    inventoryItemName: 'Lemon',
    batchNumber: 'LM-2025-001',
    receivedQty: '60.000',
    unitCost: '0.140',
    receivedAt: '2025-03-06T07:00:00Z',
    expiryDate: '2025-03-20T00:00:00Z',
  },
  {
    inventoryItemName: 'Butter',
    batchNumber: 'BT-2025-001',
    receivedQty: '1000.000',
    unitCost: '0.007',
    receivedAt: '2025-03-01T10:00:00Z',
    expiryDate: '2025-04-01T00:00:00Z',
  },
];

async function seedStockBatches(
  orgId: string,
  branchCode: string,
  inventoryItemIds: Record<string, string>,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping stock batches`);
    return { created: 0, skipped: 0 };
  }

  for (const batch of STOCK_BATCHES_SEED) {
    const itemId = inventoryItemIds[batch.inventoryItemName];
    if (!itemId) {
      console.log(`  ⚠️  InventoryItem "${batch.inventoryItemName}" not found — skipping batch`);
      continue;
    }

    // Check if batch already exists (idempotent by batchNumber + branchId)
    const existing = await prisma.stockBatch.findFirst({
      where: { branchId: branch.id, itemId, batchNumber: batch.batchNumber },
    });
    if (existing) {
      console.log(`  ⏭  StockBatch "${batch.batchNumber}" already exists — skipped`);
      skipped++;
      continue;
    }

    await prisma.stockBatch.create({
      data: {
        orgId,
        branchId: branch.id,
        itemId,
        batchNumber: batch.batchNumber,
        receivedQty: batch.receivedQty,
        remainingQty: batch.receivedQty,
        unitCost: batch.unitCost,
        expiryDate: batch.expiryDate ? new Date(batch.expiryDate) : null,
        receivedAt: new Date(batch.receivedAt),
      },
    });
    console.log(
      `  ✅ StockBatch "${batch.batchNumber}" (${batch.inventoryItemName}: ${batch.receivedQty} @ $${batch.unitCost}) created`,
    );
    created++;
  }

  return { created, skipped };
}

// ── M10: POS Orders Seed ──

interface OrderSeed {
  orderNumber: string;
  serviceType: ServiceType;
  status: OrderStatus;
  tableLabel?: string;
  userEmail: string;
  items: {
    menuItemName: string;
    servingLabel?: string;
    quantity: number;
    unitPrice: number;
  }[];
  notes?: string;
}

const ORDERS_SEED: OrderSeed[] = [
  {
    orderNumber: 'ORD-000001',
    serviceType: ServiceType.DINE_IN,
    status: OrderStatus.NEW,
    tableLabel: 'T1',
    userEmail: 'waiter@demo.local',
    items: [
      { menuItemName: 'Caesar Salad', quantity: 1, unitPrice: 26000 },
      { menuItemName: 'Grilled Chicken Breast', quantity: 2, unitPrice: 42000 },
    ],
  },
  {
    orderNumber: 'ORD-000002',
    serviceType: ServiceType.TAKEAWAY,
    status: OrderStatus.SENT,
    userEmail: 'cashier@demo.local',
    items: [
      { menuItemName: 'Margherita Pizza', quantity: 1, unitPrice: 38000 },
      { menuItemName: 'Lemonade', quantity: 2, unitPrice: 14000 },
    ],
  },
  {
    orderNumber: 'ORD-000003',
    serviceType: ServiceType.DINE_IN,
    status: OrderStatus.IN_KITCHEN,
    tableLabel: 'T3',
    userEmail: 'waiter@demo.local',
    items: [
      { menuItemName: 'Beef Burger', quantity: 1, unitPrice: 40000 },
      { menuItemName: 'French Fries', quantity: 1, unitPrice: 12000 },
      { menuItemName: 'Iced Tea', quantity: 1, unitPrice: 12000 },
    ],
  },
  {
    orderNumber: 'ORD-000004',
    serviceType: ServiceType.DINE_IN,
    status: OrderStatus.SERVED,
    tableLabel: 'T2',
    userEmail: 'waiter@demo.local',
    items: [{ menuItemName: 'Tomato Soup', quantity: 2, unitPrice: 16000 }],
  },
  {
    orderNumber: 'ORD-000005',
    serviceType: ServiceType.TAKEAWAY,
    status: OrderStatus.CLOSED,
    userEmail: 'cashier@demo.local',
    items: [
      { menuItemName: 'Pasta Carbonara', quantity: 1, unitPrice: 36000 },
      { menuItemName: 'Espresso', quantity: 1, unitPrice: 9000 },
    ],
    notes: 'Customer picked up',
  },
  {
    orderNumber: 'ORD-000006',
    serviceType: ServiceType.DINE_IN,
    status: OrderStatus.VOIDED,
    tableLabel: 'T5',
    userEmail: 'manager@demo.local',
    items: [{ menuItemName: 'Chocolate Lava Cake', quantity: 1, unitPrice: 24000 }],
    notes: 'Customer cancelled before preparation',
  },
];

const SEEDED_SENT_STATES: OrderStatus[] = [
  OrderStatus.SENT,
  OrderStatus.IN_KITCHEN,
  OrderStatus.READY,
  OrderStatus.SERVED,
  OrderStatus.CLOSED,
];

async function seedOrders(
  orgId: string,
  branchCode: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping orders`);
    return { created: 0, skipped: 0 };
  }

  for (const order of ORDERS_SEED) {
    // Check idempotency by orderNumber
    const existing = await prisma.order.findUnique({
      where: { branchId_orderNumber: { branchId: branch.id, orderNumber: order.orderNumber } },
    });
    // E1F (S7): an order past NEW has had its lines sent; stamp them so it can be paid and is
    // never ticketed twice. Idempotent: it only fills a line whose sent_at is still empty.
    const wasSent = SEEDED_SENT_STATES.includes(order.status);
    if (existing) {
      if (wasSent) {
        await prisma.orderItem.updateMany({
          where: { orderId: existing.id, sentAt: null, voidedAt: null },
          data: { sentAt: existing.createdAt },
        });
      }
      console.log(`  ⏭  Order "${order.orderNumber}" already exists — skipped`);
      skipped++;
      continue;
    }

    // Resolve user
    const user = await prisma.user.findUnique({ where: { email: order.userEmail } });
    if (!user) {
      console.log(`  ⚠️  User "${order.userEmail}" not found — skipping order`);
      continue;
    }

    // Resolve table
    let tableId: string | null = null;
    if (order.tableLabel) {
      const table = await prisma.table.findUnique({
        where: { branchId_label: { branchId: branch.id, label: order.tableLabel } },
      });
      tableId = table?.id ?? null;
    }

    // Resolve items
    const itemsData: {
      menuItemId: string;
      menuItemServingId: string | null;
      quantity: number;
      price: number;
      subtotal: number;
    }[] = [];

    for (const item of order.items) {
      const menuItem = await prisma.menuItem.findFirst({
        where: { branchId: branch.id, name: item.menuItemName },
      });
      if (!menuItem) {
        console.log(`  ⚠️  MenuItem "${item.menuItemName}" not found — skipping item`);
        continue;
      }

      let servingId: string | null = null;
      if (item.servingLabel) {
        const serving = await prisma.menuItemServing.findFirst({
          where: { menuItemId: menuItem.id, label: item.servingLabel },
        });
        servingId = serving?.id ?? null;
      }

      itemsData.push({
        menuItemId: menuItem.id,
        menuItemServingId: servingId,
        quantity: item.quantity,
        price: item.unitPrice,
        subtotal: item.unitPrice * item.quantity,
      });
    }

    const subtotal = itemsData.reduce((sum, i) => sum + i.subtotal, 0);

    await prisma.order.create({
      data: {
        orgId,
        branchId: branch.id,
        userId: user.id,
        tableId,
        orderNumber: order.orderNumber,
        status: order.status,
        serviceType: order.serviceType,
        subtotal,
        tax: 0,
        discount: 0,
        total: subtotal,
        notes: order.notes,
        items: {
          create: itemsData.map((i) => ({
            menuItemId: i.menuItemId,
            menuItemServingId: i.menuItemServingId,
            quantity: i.quantity,
            price: i.price,
            subtotal: i.subtotal,
            sentAt: wasSent ? new Date() : null,
          })),
        },
      },
    });
    console.log(
      `  ✅ Order "${order.orderNumber}" (${order.serviceType}, ${order.status}) created with ${itemsData.length} items`,
    );
    created++;
  }

  return { created, skipped };
}

// ── M11: KDS SLA Configs + Demo Tickets ──

async function seedKdsData(
  orgId: string,
  branchCode: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping KDS data`);
    return { created: 0, skipped: 0 };
  }

  // Seed SLA configs for KITCHEN and BAR
  const slaDefaults = [
    { station: 'KITCHEN', greenSeconds: 300, amberSeconds: 600, redSeconds: 900 },
    { station: 'BAR', greenSeconds: 180, amberSeconds: 360, redSeconds: 600 },
    { station: 'COLD_KITCHEN', greenSeconds: 240, amberSeconds: 480, redSeconds: 720 },
    { station: 'DESSERT', greenSeconds: 180, amberSeconds: 360, redSeconds: 540 },
  ];

  for (const sla of slaDefaults) {
    const existing = await prisma.kdsSlaConfig.findUnique({
      where: { branchId_station: { branchId: branch.id, station: sla.station } },
    });
    if (existing) {
      console.log(`  ⏭  KdsSlaConfig "${sla.station}" already exists — skipped`);
      skipped++;
      continue;
    }
    await prisma.kdsSlaConfig.create({
      data: {
        orgId,
        branchId: branch.id,
        station: sla.station,
        greenSeconds: sla.greenSeconds,
        amberSeconds: sla.amberSeconds,
        redSeconds: sla.redSeconds,
      },
    });
    console.log(`  ✅ KdsSlaConfig "${sla.station}" created`);
    created++;
  }

  // Create KDS tickets for the SENT order (ORD-000002)
  const sentOrder = await prisma.order.findFirst({
    where: { branchId: branch.id, status: 'SENT' },
    include: {
      items: {
        include: { menuItem: { select: { id: true, name: true, station: true } } },
      },
    },
  });

  if (sentOrder) {
    const existingTickets = await prisma.kdsTicket.findMany({
      where: { orderId: sentOrder.id, branchId: branch.id },
    });
    if (existingTickets.length > 0) {
      console.log(`  ⏭  KDS tickets for "${sentOrder.orderNumber}" already exist — skipped`);
      skipped++;
    } else {
      // Group items by station
      const stationGroups: Record<string, string[]> = {};
      for (const item of sentOrder.items) {
        const station = item.menuItem.station;
        if (station === 'NONE') continue;
        if (!stationGroups[station]) stationGroups[station] = [];
        stationGroups[station].push(item.id);
      }

      for (const [station, itemIds] of Object.entries(stationGroups)) {
        await prisma.kdsTicket.create({
          data: {
            orgId,
            branchId: branch.id,
            orderId: sentOrder.id,
            station,
            status: 'QUEUED',
            items: {
              create: itemIds.map((orderItemId) => ({ orderItemId })),
            },
          },
        });
        console.log(`  ✅ KDS ticket for "${sentOrder.orderNumber}" station=${station} created`);
        created++;
      }
    }
  }

  return { created, skipped };
}

// ── M12: Demo Discounts ──

async function seedDiscounts(
  orgId: string,
  branchCode: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping discounts`);
    return { created: 0, skipped: 0 };
  }

  // Find the NEW order (ORD-000001) for demo discounts
  const newOrder = await prisma.order.findFirst({
    where: { branchId: branch.id, status: 'NEW' },
  });
  if (!newOrder) {
    console.log(`  ⚠️  No NEW order found — skipping discounts`);
    return { created: 0, skipped: 0 };
  }

  // Check idempotency
  const existing = await prisma.discount.findFirst({
    where: { orderId: newOrder.id, branchId: branch.id },
  });
  if (existing) {
    console.log(`  ⏭  Discounts for "${newOrder.orderNumber}" already exist — skipped`);
    return { created: 0, skipped: 3 };
  }

  const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
  const waiter = await prisma.user.findUnique({ where: { email: 'waiter@demo.local' } });
  if (!owner || !waiter) {
    console.log(`  ⚠️  Demo users not found — skipping discounts`);
    return { created: 0, skipped: 0 };
  }

  // 1) Small FIXED approved discount (auto-approved, below threshold)
  await prisma.discount.create({
    data: {
      orgId,
      branchId: branch.id,
      orderId: newOrder.id,
      type: 'FIXED',
      value: 2000,
      reason: 'Returning customer loyalty',
      status: 'APPROVED',
      createdById: waiter.id,
      approvedById: owner.id,
      approvedAt: new Date(),
    },
  });
  console.log(`  ✅ Discount FIXED/2000/APPROVED on "${newOrder.orderNumber}" created`);
  created++;

  // 2) Large PERCENTAGE pending discount (above threshold)
  await prisma.discount.create({
    data: {
      orgId,
      branchId: branch.id,
      orderId: newOrder.id,
      type: 'PERCENTAGE',
      value: 25,
      reason: 'VIP guest — pending manager approval',
      status: 'PENDING',
      createdById: waiter.id,
    },
  });
  console.log(`  ✅ Discount PERCENTAGE/25/PENDING on "${newOrder.orderNumber}" created`);
  created++;

  // 3) Rejected discount
  await prisma.discount.create({
    data: {
      orgId,
      branchId: branch.id,
      orderId: newOrder.id,
      type: 'FIXED',
      value: 50000,
      reason: 'Excessive discount request',
      status: 'REJECTED',
      createdById: waiter.id,
      rejectedById: owner.id,
      rejectedAt: new Date(),
      rejectionReason: 'Amount exceeds policy limit',
    },
  });
  console.log(`  ✅ Discount FIXED/50000/REJECTED on "${newOrder.orderNumber}" created`);
  created++;

  return { created, skipped };
}

// ── M13: Payments Demo Data ──

async function seedPayments(
  orgId: string,
  branchCode: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping payments`);
    return { created: 0, skipped: 0 };
  }

  // Find the SERVED order (ORD-000004) for payment demo
  const servedOrder = await prisma.order.findUnique({
    where: { branchId_orderNumber: { branchId: branch.id, orderNumber: 'ORD-000004' } },
  });
  if (!servedOrder) {
    console.log(`  ⚠️  Order "ORD-000004" not found — skipping payments`);
    return { created: 0, skipped: 0 };
  }

  // Idempotency check
  const existingPayment = await prisma.payment.findFirst({
    where: { orderId: servedOrder.id, branchId: branch.id },
  });
  if (existingPayment) {
    console.log(`  ⏭  Payments for "ORD-000004" already exist — skipped`);
    return { created: 0, skipped: 3 };
  }

  const cashier = await prisma.user.findUnique({ where: { email: 'cashier@demo.local' } });
  if (!cashier) {
    console.log(`  ⚠️  Cashier user not found — skipping payments`);
    return { created: 0, skipped: 0 };
  }

  // 1) Cash payment — full amount for the SERVED order (split payment demo: part cash)
  await prisma.payment.create({
    data: {
      orgId,
      branchId: branch.id,
      orderId: servedOrder.id,
      amount: 8.0,
      method: 'CASH',
      status: 'COMPLETED',
      metadata: { changeDue: 0, note: 'Split payment — cash portion' },
    },
  });
  console.log(`  ✅ Payment CASH/8.00/COMPLETED on "ORD-000004" created`);
  created++;

  // 2) Card payment — remainder of split payment
  await prisma.payment.create({
    data: {
      orgId,
      branchId: branch.id,
      orderId: servedOrder.id,
      amount: 4.0,
      method: 'CARD',
      status: 'COMPLETED',
      transactionId: 'TXN-CARD-DEMO-001',
      metadata: { cardLast4: '4242' },
    },
  });
  console.log(`  ✅ Payment CARD/4.00/COMPLETED on "ORD-000004" created`);
  created++;

  // 3) MOMO payment intent — demonstrates async lifecycle
  const intent = await prisma.paymentIntent.create({
    data: {
      orgId,
      branchId: branch.id,
      orderId: servedOrder.id,
      provider: 'MTN',
      amount: 12.0,
      currency: 'UGX',
      status: 'SUCCEEDED',
      providerRef: 'MTN-DEMO-REF-001',
      externalId: 'demo-external-id-001',
      customerPhone: '256700000000',
      requestedAmount: 12.0,
      confirmedAmount: 12.0,
      requestedMsisdn: '256700000000',
      confirmedMsisdn: '256700000000',
      metadata: { phoneNumber: '+256700000000' },
    },
  });
  console.log(`  ✅ PaymentIntent MTN/SUCCEEDED/12.00 on "ORD-000004" created`);
  created++;

  // 4) Manual-reference payment — offline fallback demo (UNVERIFIED)
  await prisma.payment.create({
    data: {
      orgId,
      branchId: branch.id,
      orderId: servedOrder.id,
      amount: 5.0,
      method: 'MOMO',
      status: 'COMPLETED',
      captureMode: 'MANUAL_REFERENCE',
      verificationStatus: 'UNVERIFIED',
      externalTransactionId: 'MTN-TXN-MANUAL-DEMO-001',
      payerPhone: '256700000001',
      postedAt: new Date(),
      enteredById: cashier.id,
      verificationNote: 'Customer showed SMS confirmation on phone',
      metadata: { provider: 'MTN', captureMode: 'MANUAL_REFERENCE' },
    },
  });
  console.log(`  ✅ Payment MOMO/MANUAL_REFERENCE/5.00/UNVERIFIED on "ORD-000004" created`);
  created++;

  return { created, skipped };
}

// ── Shifts + Tills (M15) ──

async function seedShiftsAndTills(
  orgId: string,
  branchCode: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping shifts/tills`);
    return { created: 0, skipped: 0 };
  }

  const cashier = await prisma.user.findUnique({ where: { email: 'cashier@demo.local' } });
  const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
  if (!cashier || !owner) {
    console.log(`  ⚠️  Demo users not found — skipping shifts/tills`);
    return { created: 0, skipped: 0 };
  }

  // Idempotency: check if shifts already exist
  const existingShift = await prisma.shift.findFirst({
    where: { branchId: branch.id },
  });
  if (existingShift) {
    console.log(`  ⏭  Shifts for branch "${branchCode}" already exist — skipped`);
    return { created: 0, skipped: 3 };
  }

  // 1) Closed shift with summary
  const closedShift = await prisma.shift.create({
    data: {
      orgId,
      branchId: branch.id,
      shiftNumber: 'SHF-000001',
      openedById: cashier.id,
      closedById: owner.id,
      status: 'CLOSED',
      openedAt: new Date('2026-03-25T06:00:00Z'),
      closedAt: new Date('2026-03-25T14:00:00Z'),
      notes: 'Morning shift — completed',
    },
  });
  console.log(`  ✅ Shift SHF-000001 (CLOSED) created`);
  created++;

  // Summary for the closed shift
  await prisma.shiftCloseSummary.create({
    data: {
      shiftId: closedShift.id,
      orgId,
      branchId: branch.id,
      grossSales: 150000,
      cashSales: 90000,
      momoSales: 40000,
      cardSales: 20000,
      refundCashOut: 5000,
      safeDropTotal: 30000,
      pickupTotal: 0,
      expectedCash: 55000,
      countedCash: 54500,
      variance: -500,
      ordersClosedCount: 12,
      refundsCount: 1,
      generatedById: owner.id,
    },
  });
  console.log(`  ✅ ShiftCloseSummary for SHF-000001 created`);
  created++;

  // Closed till for the closed shift
  const closedTill = await prisma.tillSession.create({
    data: {
      orgId,
      branchId: branch.id,
      shiftId: closedShift.id,
      tillCode: 'TILL-01',
      operatorUserId: cashier.id,
      openedById: cashier.id,
      closedById: owner.id,
      openingFloat: 50000,
      expectedCash: 55000,
      countedCash: 54500,
      variance: -500,
      varianceStatus: 'SHORT',
      status: 'RECONCILED',
      openedAt: new Date('2026-03-25T06:05:00Z'),
      reconciledAt: new Date('2026-03-25T13:55:00Z'),
      closedAt: new Date('2026-03-25T13:55:00Z'),
      notes: 'Minor variance — coins',
    },
  });
  console.log(`  ✅ TillSession TILL-01 (RECONCILED) created`);
  created++;

  // Cash movements for the closed till
  await prisma.cashMovement.create({
    data: {
      orgId,
      branchId: branch.id,
      tillSessionId: closedTill.id,
      shiftId: closedShift.id,
      type: 'OPENING_FLOAT',
      amount: 50000,
      reason: 'Opening float',
      createdById: cashier.id,
    },
  });
  console.log(`  ✅ CashMovement OPENING_FLOAT/50000 created`);
  created++;

  await prisma.cashMovement.create({
    data: {
      orgId,
      branchId: branch.id,
      tillSessionId: closedTill.id,
      shiftId: closedShift.id,
      type: 'SAFE_DROP',
      amount: 30000,
      reason: 'Excess cash removal mid-shift',
      createdById: cashier.id,
    },
  });
  console.log(`  ✅ CashMovement SAFE_DROP/30000 created`);
  created++;

  // 2) Currently open shift
  const openShift = await prisma.shift.create({
    data: {
      orgId,
      branchId: branch.id,
      shiftNumber: 'SHF-000002',
      openedById: cashier.id,
      status: 'OPEN',
      openedAt: new Date('2026-03-26T06:00:00Z'),
      notes: 'Current shift — ongoing',
    },
  });
  console.log(`  ✅ Shift SHF-000002 (OPEN) created`);
  created++;

  // Open till for the current shift
  const openTill = await prisma.tillSession.create({
    data: {
      orgId,
      branchId: branch.id,
      shiftId: openShift.id,
      tillCode: 'TILL-01',
      operatorUserId: cashier.id,
      openedById: cashier.id,
      openingFloat: 50000,
      expectedCash: 50000,
      status: 'OPEN',
      openedAt: new Date('2026-03-26T06:05:00Z'),
      notes: 'Active till session',
    },
  });
  console.log(`  ✅ TillSession TILL-01 (OPEN) created`);
  created++;

  await prisma.cashMovement.create({
    data: {
      orgId,
      branchId: branch.id,
      tillSessionId: openTill.id,
      shiftId: openShift.id,
      type: 'OPENING_FLOAT',
      amount: 50000,
      reason: 'Opening float',
      createdById: cashier.id,
    },
  });
  console.log(`  ✅ CashMovement OPENING_FLOAT/50000 (current) created`);
  created++;

  return { created, skipped };
}

// ── M16: Demo Reservations + Deposits ──

async function seedReservations(
  orgId: string,
  branchCode: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping reservations`);
    return { created: 0, skipped: 0 };
  }

  const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
  const waiter = await prisma.user.findUnique({ where: { email: 'waiter@demo.local' } });
  if (!owner || !waiter) {
    console.log(`  ⚠️  Demo users not found — skipping reservations`);
    return { created: 0, skipped: 0 };
  }

  // Idempotency check
  const existing = await prisma.reservation.findFirst({
    where: { branchId: branch.id },
  });
  if (existing) {
    console.log(`  ⏭  Reservations for branch "${branchCode}" already exist — skipped`);
    return { created: 0, skipped: 5 };
  }

  // Grab first table for seating demo
  const table = await prisma.table.findFirst({
    where: { branchId: branch.id },
    orderBy: { label: 'asc' },
  });

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(19, 0, 0, 0);

  const dayAfter = new Date();
  dayAfter.setDate(dayAfter.getDate() + 2);
  dayAfter.setHours(20, 0, 0, 0);

  // 1) PENDING reservation
  const r1 = await prisma.reservation.create({
    data: {
      orgId,
      branchId: branch.id,
      reservationNumber: 'RES-000001',
      customerName: 'Grace Nakamya',
      customerPhone: '+256700123456',
      partySize: 4,
      reservationAt: tomorrow,
      expectedDurationMinutes: 90,
      source: 'PHONE',
      status: 'PENDING',
      notes: 'Birthday dinner — needs cake candles',
      depositRequired: 50000,
      createdById: waiter.id,
      tableId: table?.id || null,
    },
  });
  await prisma.reservationEvent.create({
    data: {
      orgId,
      branchId: branch.id,
      reservationId: r1.id,
      type: 'CREATED',
      actorUserId: waiter.id,
      message: 'Reservation created via phone call',
    },
  });
  console.log(`  ✅ Reservation RES-000001 (PENDING) created`);
  created++;

  // 2) CONFIRMED with deposit
  const r2 = await prisma.reservation.create({
    data: {
      orgId,
      branchId: branch.id,
      reservationNumber: 'RES-000002',
      customerName: 'Daniel Okello',
      customerPhone: '+256771234567',
      partySize: 6,
      reservationAt: tomorrow,
      expectedDurationMinutes: 120,
      source: 'WHATSAPP',
      status: 'CONFIRMED',
      confirmedAt: new Date(),
      depositRequired: 100000,
      createdById: waiter.id,
      updatedById: owner.id,
      tableId: table?.id || null,
    },
  });
  await prisma.reservationDeposit.create({
    data: {
      orgId,
      branchId: branch.id,
      reservationId: r2.id,
      amount: 100000,
      status: 'RECEIVED',
      method: 'MOBILE_MONEY',
      reference: 'MTN-REF-98765',
      recordedById: owner.id,
    },
  });
  await prisma.reservationEvent.create({
    data: {
      orgId,
      branchId: branch.id,
      reservationId: r2.id,
      type: 'CREATED',
      actorUserId: waiter.id,
      message: 'Reservation created via WhatsApp',
    },
  });
  await prisma.reservationEvent.create({
    data: {
      orgId,
      branchId: branch.id,
      reservationId: r2.id,
      type: 'CONFIRMED',
      actorUserId: owner.id,
      message: 'Reservation confirmed',
    },
  });
  await prisma.reservationEvent.create({
    data: {
      orgId,
      branchId: branch.id,
      reservationId: r2.id,
      type: 'DEPOSIT_RECORDED',
      actorUserId: owner.id,
      message: 'Deposit of 100000 recorded via MOBILE_MONEY',
    },
  });
  console.log(`  ✅ Reservation RES-000002 (CONFIRMED + deposit) created`);
  created++;

  // 3) SEATED reservation
  const r3 = await prisma.reservation.create({
    data: {
      orgId,
      branchId: branch.id,
      reservationNumber: 'RES-000003',
      customerName: 'Sarah Achieng',
      partySize: 2,
      reservationAt: new Date(),
      source: 'WALK_IN',
      status: 'SEATED',
      confirmedAt: new Date(),
      seatedAt: new Date(),
      createdById: waiter.id,
      updatedById: waiter.id,
      tableId: table?.id || null,
    },
  });
  await prisma.reservationEvent.create({
    data: {
      orgId,
      branchId: branch.id,
      reservationId: r3.id,
      type: 'CREATED',
      actorUserId: waiter.id,
      message: 'Walk-in reservation',
    },
  });
  await prisma.reservationEvent.create({
    data: {
      orgId,
      branchId: branch.id,
      reservationId: r3.id,
      type: 'SEATED',
      actorUserId: waiter.id,
      message: 'Party seated',
    },
  });
  console.log(`  ✅ Reservation RES-000003 (SEATED) created`);
  created++;

  // 4) CANCELLED reservation
  const r4 = await prisma.reservation.create({
    data: {
      orgId,
      branchId: branch.id,
      reservationNumber: 'RES-000004',
      customerName: 'Peter Ssemakula',
      customerPhone: '+256780111222',
      partySize: 3,
      reservationAt: dayAfter,
      source: 'INSTAGRAM',
      status: 'CANCELLED',
      cancelledAt: new Date(),
      createdById: waiter.id,
      updatedById: owner.id,
    },
  });
  await prisma.reservationEvent.create({
    data: {
      orgId,
      branchId: branch.id,
      reservationId: r4.id,
      type: 'CANCELLED',
      actorUserId: owner.id,
      message: 'Customer cancelled — schedule conflict',
    },
  });
  console.log(`  ✅ Reservation RES-000004 (CANCELLED) created`);
  created++;

  // 5) NO_SHOW reservation
  const r5 = await prisma.reservation.create({
    data: {
      orgId,
      branchId: branch.id,
      reservationNumber: 'RES-000005',
      customerName: 'Amina Nambi',
      customerPhone: '+256700555666',
      partySize: 5,
      reservationAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // yesterday
      source: 'PHONE',
      status: 'NO_SHOW',
      confirmedAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
      noShowAt: new Date(Date.now() - 23 * 60 * 60 * 1000),
      createdById: waiter.id,
      updatedById: owner.id,
    },
  });
  await prisma.reservationEvent.create({
    data: {
      orgId,
      branchId: branch.id,
      reservationId: r5.id,
      type: 'NO_SHOW',
      actorUserId: owner.id,
      message: 'Marked as no-show after 30 minutes past reservation time',
    },
  });
  console.log(`  ✅ Reservation RES-000005 (NO_SHOW) created`);
  created++;

  return { created, skipped };
}

// ── M17: Events + Booking Portal + Ticketing ──

async function seedEvents(
  orgId: string,
  branchCode: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping events`);
    return { created: 0, skipped: 0 };
  }

  const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
  const waiter = await prisma.user.findUnique({ where: { email: 'waiter@demo.local' } });
  if (!owner || !waiter) {
    console.log(`  ⚠️  Demo users not found — skipping events`);
    return { created: 0, skipped: 0 };
  }

  // Idempotency check
  const existing = await prisma.event.findFirst({
    where: { branchId: branch.id },
  });
  if (existing) {
    console.log(`  ⏭  Events for branch "${branchCode}" already exist — skipped`);
    return { created: 0, skipped: 3 };
  }

  const nextFriday = new Date();
  nextFriday.setDate(nextFriday.getDate() + ((5 - nextFriday.getDay() + 7) % 7 || 7));
  nextFriday.setHours(20, 0, 0, 0);

  const nextSaturday = new Date(nextFriday);
  nextSaturday.setDate(nextSaturday.getDate() + 1);
  nextSaturday.setHours(18, 0, 0, 0);

  // 1) DRAFT event
  await prisma.event.create({
    data: {
      orgId,
      branchId: branch.id,
      eventNumber: 'EVT-000001',
      title: 'Jazz Night — Draft',
      description: 'An upcoming jazz event still in planning',
      startsAt: nextFriday,
      endsAt: new Date(nextFriday.getTime() + 4 * 60 * 60 * 1000),
      capacity: 80,
      status: 'DRAFT',
      createdById: owner.id,
    },
  });
  await prisma.eventAuditLog.create({
    data: {
      orgId,
      branchId: branch.id,
      eventId: (await prisma.event.findFirst({
        where: { branchId: branch.id, eventNumber: 'EVT-000001' },
      }))!.id,
      type: 'EVENT_CREATED',
      actorUserId: owner.id,
      message: 'Event EVT-000001 created: "Jazz Night — Draft"',
    },
  });
  console.log(`  ✅ Event EVT-000001 (DRAFT) created`);
  created++;

  // 2) PUBLISHED/OPEN event with ticket classes, bookings, tickets, check-ins
  const evt2 = await prisma.event.create({
    data: {
      orgId,
      branchId: branch.id,
      eventNumber: 'EVT-000002',
      title: 'Saturday Vibes Party',
      slug: 'saturday-vibes-party',
      portalKey: 'demo-portal-key-001',
      description: 'Live DJ, cocktails, and good vibes every Saturday!',
      startsAt: nextSaturday,
      endsAt: new Date(nextSaturday.getTime() + 5 * 60 * 60 * 1000),
      bookingOpensAt: new Date(),
      bookingClosesAt: nextSaturday,
      capacity: 150,
      soldCount: 5,
      checkedInCount: 1,
      status: 'OPEN',
      publishedAt: new Date(),
      createdById: owner.id,
      updatedById: owner.id,
    },
  });

  // Ticket classes
  const tcGeneral = await prisma.eventTicketClass.create({
    data: {
      orgId,
      branchId: branch.id,
      eventId: evt2.id,
      name: 'General Admission',
      type: 'GENERAL',
      price: 25000,
      capacity: 100,
      soldCount: 3,
      sortOrder: 0,
    },
  });

  const tcVip = await prisma.eventTicketClass.create({
    data: {
      orgId,
      branchId: branch.id,
      eventId: evt2.id,
      name: 'VIP Table',
      type: 'VIP',
      price: 100000,
      capacity: 50,
      soldCount: 2,
      sortOrder: 1,
      notes: 'Includes reserved table and a bottle',
    },
  });

  // Booking 1: CONFIRMED with tickets issued + 1 checked in
  const bkg1 = await prisma.eventBooking.create({
    data: {
      orgId,
      branchId: branch.id,
      eventId: evt2.id,
      ticketClassId: tcGeneral.id,
      bookingNumber: 'BKG-000001',
      customerName: 'Grace Nakamya',
      customerPhone: '+256700123456',
      quantity: 3,
      subtotal: 75000,
      status: 'CHECKED_IN',
      confirmedAt: new Date(),
      checkedInAt: new Date(),
      bookedById: waiter.id,
    },
  });

  // Issue 3 tickets for booking 1
  const tkt1 = await prisma.eventTicket.create({
    data: {
      orgId,
      branchId: branch.id,
      eventId: evt2.id,
      bookingId: bkg1.id,
      ticketClassId: tcGeneral.id,
      ticketNumber: 'TKT-000001',
      holderName: 'Grace Nakamya',
      holderPhone: '+256700123456',
      status: 'CHECKED_IN',
      checkedInAt: new Date(),
      qrToken: 'demo-qr-token-001',
    },
  });
  await prisma.eventTicket.create({
    data: {
      orgId,
      branchId: branch.id,
      eventId: evt2.id,
      bookingId: bkg1.id,
      ticketClassId: tcGeneral.id,
      ticketNumber: 'TKT-000002',
      holderName: 'Grace Nakamya',
      status: 'ISSUED',
      qrToken: 'demo-qr-token-002',
    },
  });
  await prisma.eventTicket.create({
    data: {
      orgId,
      branchId: branch.id,
      eventId: evt2.id,
      bookingId: bkg1.id,
      ticketClassId: tcGeneral.id,
      ticketNumber: 'TKT-000003',
      holderName: 'Grace Nakamya',
      status: 'ISSUED',
      qrToken: 'demo-qr-token-003',
    },
  });

  // Check-in record for ticket 1
  await prisma.eventCheckIn.create({
    data: {
      orgId,
      branchId: branch.id,
      eventId: evt2.id,
      bookingId: bkg1.id,
      ticketId: tkt1.id,
      actorUserId: waiter.id,
      status: 'SUCCESS',
      message: 'Welcome!',
    },
  });

  // Booking 2: CONFIRMED VIP booking (no tickets issued yet)
  await prisma.eventBooking.create({
    data: {
      orgId,
      branchId: branch.id,
      eventId: evt2.id,
      ticketClassId: tcVip.id,
      bookingNumber: 'BKG-000002',
      customerName: 'Daniel Okello',
      customerPhone: '+256771234567',
      customerEmail: 'daniel@example.com',
      quantity: 2,
      subtotal: 200000,
      depositAmount: 100000,
      status: 'CONFIRMED',
      confirmedAt: new Date(),
      bookedById: owner.id,
      notes: 'VIP table near stage',
    },
  });

  // Booking 3: CANCELLED booking
  await prisma.eventBooking.create({
    data: {
      orgId,
      branchId: branch.id,
      eventId: evt2.id,
      ticketClassId: tcGeneral.id,
      bookingNumber: 'BKG-000003',
      customerName: 'Peter Ssemakula',
      quantity: 1,
      subtotal: 25000,
      status: 'CANCELLED',
      confirmedAt: new Date(Date.now() - 86400000),
      cancelledAt: new Date(),
      bookedById: waiter.id,
      notes: 'Customer requested cancellation',
    },
  });

  // Audit logs for event 2
  await prisma.eventAuditLog.create({
    data: {
      orgId,
      branchId: branch.id,
      eventId: evt2.id,
      type: 'EVENT_CREATED',
      actorUserId: owner.id,
      message: 'Event EVT-000002 created: "Saturday Vibes Party"',
    },
  });
  await prisma.eventAuditLog.create({
    data: {
      orgId,
      branchId: branch.id,
      eventId: evt2.id,
      type: 'EVENT_PUBLISHED',
      actorUserId: owner.id,
      message: 'Event published with portal key demo-portal-key-001',
    },
  });
  await prisma.eventAuditLog.create({
    data: {
      orgId,
      branchId: branch.id,
      eventId: evt2.id,
      bookingId: bkg1.id,
      type: 'BOOKING_CREATED',
      actorUserId: waiter.id,
      message: 'Booking BKG-000001 created for Grace Nakamya (3 × General Admission)',
    },
  });
  await prisma.eventAuditLog.create({
    data: {
      orgId,
      branchId: branch.id,
      eventId: evt2.id,
      bookingId: bkg1.id,
      ticketId: tkt1.id,
      type: 'TICKET_CHECKED_IN',
      actorUserId: waiter.id,
      message: 'Ticket TKT-000001 checked in',
    },
  });

  console.log(
    `  ✅ Event EVT-000002 (OPEN + ticket classes + bookings + tickets + check-in) created`,
  );
  created++;

  // 3) CANCELLED event
  await prisma.event.create({
    data: {
      orgId,
      branchId: branch.id,
      eventNumber: 'EVT-000003',
      title: 'Cancelled Karaoke Night',
      description: 'Was planned but cancelled due to low interest',
      startsAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      capacity: 40,
      status: 'CANCELLED',
      cancelledAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      createdById: owner.id,
    },
  });
  console.log(`  ✅ Event EVT-000003 (CANCELLED) created`);
  created++;

  return { created, skipped };
}

// ── M18: Anomaly Detection + Anti-Theft Signals ──

async function seedAnalyticsData(
  orgId: string,
  branchCode: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping analytics data`);
    return { created: 0, skipped: 0 };
  }

  const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
  if (!owner) {
    console.log(`  ⚠️  Owner user not found — skipping analytics data`);
    return { created: 0, skipped: 0 };
  }

  // ── Risk Thresholds (idempotent by orgId + key) ──
  const thresholds = [
    {
      key: 'void_rate_pct',
      name: 'Void Rate %',
      value: 10,
      unit: '%',
      description: 'Alert when void rate exceeds this % in a shift',
    },
    {
      key: 'discount_limit_per_hour',
      name: 'Discount Limit per Hour',
      value: 5,
      unit: 'count',
      description: 'Max discounts per staff member per hour before alert',
    },
    {
      key: 'cash_variance_limit',
      name: 'Cash Variance Limit',
      value: 5000,
      unit: 'UGX',
      description: 'Cash variance in UGX that triggers an alert',
    },
    {
      key: 'late_close_hours',
      name: 'Late Close Hours',
      value: 2,
      unit: 'hours',
      description: 'Hours past scheduled close time before alert is raised',
    },
    {
      key: 'refund_spike_per_hour',
      name: 'Refund Spike per Hour',
      value: 3,
      unit: 'count',
      description: 'Max refunds per staff member per hour before alert',
    },
    {
      key: 'price_override_enabled',
      name: 'Price Override Monitoring',
      boolValue: true,
      description: 'Enable monitoring of price override anomalies',
    },
  ];

  for (const t of thresholds) {
    const existing = await prisma.riskThreshold.findUnique({
      where: { orgId_key: { orgId, key: t.key } },
    });
    if (existing) {
      console.log(`  ⏭  RiskThreshold "${t.key}" already exists — skipped`);
      skipped++;
    } else {
      await prisma.riskThreshold.create({
        data: {
          orgId,
          branchId: branch.id,
          key: t.key,
          name: t.name,
          value: t.value !== undefined ? t.value : null,
          boolValue: t.boolValue !== undefined ? t.boolValue : null,
          unit: t.unit ?? null,
          description: t.description ?? null,
        },
      });
      console.log(`  ✅ RiskThreshold "${t.key}" created`);
      created++;
    }
  }

  // ── Anomaly Rules (idempotent by orgId + code) ──
  const rules = [
    {
      code: 'VOID-SPIKE-01',
      name: 'Void Spike per Staff',
      type: 'VOID_SPIKE' as const,
      description: 'Flags staff with excessive void transactions in a shift',
      severity: 'HIGH' as const,
      metricKey: 'void_count',
      operator: 'GT',
      thresholdValue: 5,
      windowMinutes: 60,
      appliesToEntityType: 'STAFF' as const,
    },
    {
      code: 'DISC-ABUSE-01',
      name: 'Discount Abuse per Staff',
      type: 'DISCOUNT_ABUSE' as const,
      description: 'Flags staff applying excessive discounts per hour',
      severity: 'MEDIUM' as const,
      metricKey: 'discount_count',
      operator: 'GT',
      thresholdValue: 5,
      windowMinutes: 60,
      appliesToEntityType: 'STAFF' as const,
    },
    {
      code: 'CASH-VAR-01',
      name: 'Cash Variance Alert',
      type: 'CASH_VARIANCE' as const,
      description: 'Flags till sessions with large cash discrepancies',
      severity: 'HIGH' as const,
      metricKey: 'cash_variance_ugx',
      operator: 'GT',
      thresholdValue: 5000,
      windowMinutes: null,
      appliesToEntityType: 'TILL' as const,
    },
    {
      code: 'LATE-CLOSE-01',
      name: 'Late Shift Close',
      type: 'LATE_CLOSE' as const,
      description: 'Flags shifts closed significantly later than scheduled',
      severity: 'LOW' as const,
      metricKey: 'hours_past_close',
      operator: 'GT',
      thresholdValue: 2,
      windowMinutes: null,
      appliesToEntityType: 'SHIFT' as const,
    },
    {
      code: 'REFUND-SPIKE-01',
      name: 'Refund Spike per Staff',
      type: 'REFUND_SPIKE' as const,
      description: 'Flags staff processing excessive refunds per hour',
      severity: 'HIGH' as const,
      metricKey: 'refund_count',
      operator: 'GT',
      thresholdValue: 3,
      windowMinutes: 60,
      appliesToEntityType: 'STAFF' as const,
    },
  ];

  for (const r of rules) {
    const existing = await prisma.anomalyRule.findUnique({
      where: { orgId_code: { orgId, code: r.code } },
    });
    if (existing) {
      console.log(`  ⏭  AnomalyRule "${r.code}" already exists — skipped`);
      skipped++;
    } else {
      await prisma.anomalyRule.create({
        data: {
          orgId,
          branchId: branch.id,
          code: r.code,
          name: r.name,
          type: r.type,
          description: r.description,
          status: 'ACTIVE',
          severity: r.severity,
          metricKey: r.metricKey,
          operator: r.operator,
          thresholdValue: r.thresholdValue,
          windowMinutes: r.windowMinutes ?? null,
          appliesToEntityType: r.appliesToEntityType,
          createdById: owner.id,
        },
      });
      console.log(`  ✅ AnomalyRule "${r.code}" created`);
      created++;
    }
  }

  // ── Sample Anomaly Event (idempotent: check if any event exists) ──
  const cashier = await prisma.user.findUnique({ where: { email: 'cashier@demo.local' } });
  const existingEvent = await prisma.anomalyEvent.findFirst({
    where: { orgId, branchId: branch.id },
  });
  if (existingEvent) {
    console.log(`  ⏭  AnomalyEvent for branch "${branchCode}" already exists — skipped`);
    skipped++;
  } else if (cashier) {
    const voidRule = await prisma.anomalyRule.findUnique({
      where: { orgId_code: { orgId, code: 'VOID-SPIKE-01' } },
    });
    await prisma.anomalyEvent.create({
      data: {
        orgId,
        branchId: branch.id,
        ruleId: voidRule?.id ?? null,
        type: 'VOID_SPIKE',
        status: 'OPEN',
        severity: 'HIGH',
        entityType: 'STAFF',
        entityId: cashier.id,
        actorUserId: cashier.id,
        title: 'Void spike detected for Demo Cashier',
        description: 'Demo Cashier processed 7 voids in the last 60 minutes (threshold: 5)',
        evidence: {
          voidCount: 7,
          windowMinutes: 60,
          threshold: 5,
          period: new Date().toISOString(),
        },
      },
    });
    console.log(`  ✅ Sample AnomalyEvent (VOID_SPIKE, OPEN) created`);
    created++;
  }

  return { created, skipped };
}

// ── M19: Operational Dashboards Seed Data ──

async function seedDashboardData(
  orgId: string,
  branchCode: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping dashboard data`);
    return { created: 0, skipped: 0 };
  }

  const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
  if (!owner) {
    console.log(`  ⚠️  Owner user not found — skipping dashboard data`);
    return { created: 0, skipped: 0 };
  }

  // ── Sample KpiSnapshot (idempotent: check if any snapshot exists for branch) ──
  const existingSnapshot = await prisma.kpiSnapshot.findFirst({
    where: { orgId, branchId: branch.id },
  });
  if (existingSnapshot) {
    console.log(`  ⏭  KpiSnapshot for branch "${branchCode}" already exists — skipped`);
    skipped++;
  } else {
    await prisma.kpiSnapshot.create({
      data: {
        orgId,
        branchId: branch.id,
        scopeType: 'BRANCH',
        metricWindow: 'TODAY',
        snapshotDate: new Date(new Date().setHours(0, 0, 0, 0)),
        grossSales: 1250000,
        netSales: 1215000,
        paymentCash: 750000,
        paymentCard: 300000,
        paymentMomo: 200000,
        refundsTotal: 35000,
        ordersOpenCount: 3,
        ordersClosedCount: 44,
        lowStockCount: 2,
        anomalyOpenCount: 1,
        anomalyHighCount: 0,
        reservationsTodayCount: 5,
        eventsTodayCount: 0,
        avgOrderValue: 26596,
        calculatedAt: new Date(),
      },
    });
    console.log(`  ✅ Sample KpiSnapshot (TODAY, BRANCH) created`);
    created++;
  }

  // ── Sample KpiSubscription (idempotent: check if subscription exists for owner) ──
  const existingSub = await prisma.kpiSubscription.findFirst({
    where: { orgId, branchId: branch.id, userId: owner.id },
  });
  if (existingSub) {
    console.log(`  ⏭  KpiSubscription for owner already exists — skipped`);
    skipped++;
  } else {
    await prisma.kpiSubscription.create({
      data: {
        orgId,
        branchId: branch.id,
        userId: owner.id,
        scopeType: 'OWNER',
        status: 'ACTIVE',
        lastPingAt: new Date(),
      },
    });
    console.log(`  ✅ Sample KpiSubscription (OWNER, ACTIVE) created`);
    created++;
  }

  return { created, skipped };
}

// ── M20: Reporting v1 + Exports Seed Data ──

async function seedReportsData(
  orgId: string,
  branchCode: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findUnique({
    where: { organizationId_code: { organizationId: orgId, code: branchCode } },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchCode}" not found — skipping reports data`);
    return { created: 0, skipped: 0 };
  }

  const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
  if (!owner) {
    console.log(`  ⚠️  Owner user not found — skipping reports data`);
    return { created: 0, skipped: 0 };
  }

  // ── Sample ReportRun (idempotent: check if any report run exists for branch) ──
  const existingRun = await prisma.reportRun.findFirst({ where: { orgId, branchId: branch.id } });
  if (existingRun) {
    console.log(`  ⏭  ReportRun for branch "${branchCode}" already exists — skipped`);
    skipped++;
  } else {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

    const run = await prisma.reportRun.create({
      data: {
        orgId,
        branchId: branch.id,
        reportType: 'DAILY_SALES',
        reportWindow: 'DAY',
        requestedById: owner.id,
        status: 'COMPLETED',
        dateFrom: todayStart,
        dateTo: todayEnd,
        rowCount: 12,
        summary: {
          grossSales: '1250000',
          netSales: '1215000',
          taxTotal: '35000',
          discountTotal: '15000',
          orderCount: 12,
          avgOrderValue: '101250',
          paymentBreakdown: { CASH: '750000', CARD: '300000', MOMO: '165000' },
          refundTotal: '20000',
          refundCount: 1,
        },
        generatedAt: now,
      },
    });
    console.log(`  ✅ Sample ReportRun (DAILY_SALES, COMPLETED) created — ${run.id}`);
    created++;

    // ── Sample ExportArtifact (linked to the report run) ──
    const artifact = await prisma.exportArtifact.create({
      data: {
        orgId,
        branchId: branch.id,
        reportRunId: run.id,
        format: 'CSV',
        status: 'READY',
        fileName: `daily_sales_seed_${now.toISOString().replace(/[:.]/g, '-')}.csv`,
        mimeType: 'text/csv',
        storagePath: '/exports/daily_sales_seed.csv',
        fileSizeBytes: 512,
        checksum: 'seed-checksum-placeholder',
        generatedById: owner.id,
        readyAt: now,
      },
    });
    console.log(`  ✅ Sample ExportArtifact (CSV, READY) created — ${artifact.id}`);
    created++;
  }

  return { created, skipped };
}

// ── M22 — Documents + Uploads + Attachments ──

async function seedDocumentsData(
  orgId: string,
  branchSlug: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findFirst({
    where: { organizationId: orgId, slug: branchSlug },
  });
  if (!branch) {
    console.log('  ❌ Branch not found — skipping documents seed');
    return { created, skipped };
  }

  const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
  if (!owner) {
    console.log('  ❌ Owner user not found — skipping documents seed');
    return { created, skipped };
  }

  // Seed a StorageProviderConfig for LOCAL
  const existingConfig = await prisma.storageProviderConfig.findUnique({
    where: { orgId_providerType: { orgId, providerType: 'LOCAL' } },
  });
  if (existingConfig) {
    console.log('  ⏭  StorageProviderConfig (LOCAL) already exists — skipped');
    skipped++;
  } else {
    await prisma.storageProviderConfig.create({
      data: {
        orgId,
        providerType: 'LOCAL',
        enabled: true,
        basePath: 'uploads',
      },
    });
    console.log('  ✅ StorageProviderConfig (LOCAL) created');
    created++;
  }

  // Seed sample documents
  const sampleDocs = [
    {
      fileName: 'sample-receipt-001.pdf',
      originalFileName: 'Daily Receipt - 2026-03-30.pdf',
      mimeType: 'application/pdf',
      fileExtension: '.pdf',
      fileSizeBytes: 12480,
      checksum: 'sha256-seed-receipt-001',
      documentType: 'RECEIPT' as const,
    },
    {
      fileName: 'sample-invoice-001.pdf',
      originalFileName: 'Supplier Invoice INV-2026-0042.pdf',
      mimeType: 'application/pdf',
      fileExtension: '.pdf',
      fileSizeBytes: 28672,
      checksum: 'sha256-seed-invoice-001',
      documentType: 'INVOICE' as const,
    },
    {
      fileName: 'sample-contract-001.docx',
      originalFileName: 'Service Agreement - Nimbus Ltd.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      fileExtension: '.docx',
      fileSizeBytes: 45056,
      checksum: 'sha256-seed-contract-001',
      documentType: 'CONTRACT' as const,
    },
  ];

  for (const doc of sampleDocs) {
    const existing = await prisma.document.findFirst({
      where: { orgId, checksum: doc.checksum, status: 'ACTIVE' },
    });
    if (existing) {
      console.log(`  ⏭  Document "${doc.originalFileName}" already exists — skipped`);
      skipped++;
      continue;
    }
    const newDoc = await prisma.document.create({
      data: {
        orgId,
        branchId: branch.id,
        ...doc,
        storageProvider: 'LOCAL',
        storagePath: `${orgId}/${doc.fileName}`,
        uploadedById: owner.id,
      },
    });
    console.log(`  ✅ Document "${doc.originalFileName}" created — ${newDoc.id}`);
    created++;
  }

  return { created, skipped };
}

// ── M23: Employees + Contracts + HR Core seed ──

async function seedHrData(
  orgId: string,
  branchSlug: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findFirst({
    where: { organizationId: orgId, slug: branchSlug },
  });
  if (!branch) {
    console.log('  ❌ Branch not found — skipping HR seed');
    return { created, skipped };
  }

  const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
  if (!owner) {
    console.log('  ❌ Owner user not found — skipping HR seed');
    return { created, skipped };
  }

  // Seed Positions
  const positions = [
    { code: 'HEAD-CHEF', title: 'Head Chef', department: 'Kitchen', level: 'Senior' },
    { code: 'SOUS-CHEF', title: 'Sous Chef', department: 'Kitchen', level: 'Mid' },
    { code: 'LINE-COOK', title: 'Line Cook', department: 'Kitchen', level: 'Junior' },
    { code: 'HEAD-WAITER', title: 'Head Waiter', department: 'Service', level: 'Senior' },
    { code: 'WAITER', title: 'Waiter', department: 'Service', level: 'Junior' },
    { code: 'BARTENDER', title: 'Bartender', department: 'Bar', level: 'Mid' },
    { code: 'CASHIER', title: 'Cashier', department: 'Front', level: 'Junior' },
    { code: 'MANAGER', title: 'Restaurant Manager', department: 'Management', level: 'Senior' },
  ];

  const positionIds: Record<string, string> = {};

  for (const pos of positions) {
    const existing = await prisma.position.findUnique({
      where: { orgId_code: { orgId, code: pos.code } },
    });
    if (existing) {
      console.log(`  ⏭  Position "${pos.code}" already exists — skipped`);
      positionIds[pos.code] = existing.id;
      skipped++;
    } else {
      const p = await prisma.position.create({
        data: { orgId, branchId: branch.id, ...pos, active: true },
      });
      console.log(`  ✅ Position "${pos.code}" created`);
      positionIds[pos.code] = p.id;
      created++;
    }
  }

  // Seed Compensation Profiles
  const compProfiles = [
    {
      code: 'MONTHLY-SENIOR',
      salaryBasis: 'MONTHLY' as const,
      baseAmount: 5000000,
      currency: 'UGX',
    },
    { code: 'MONTHLY-MID', salaryBasis: 'MONTHLY' as const, baseAmount: 3000000, currency: 'UGX' },
    {
      code: 'MONTHLY-JUNIOR',
      salaryBasis: 'MONTHLY' as const,
      baseAmount: 1500000,
      currency: 'UGX',
    },
    { code: 'DAILY-CASUAL', salaryBasis: 'DAILY' as const, baseAmount: 50000, currency: 'UGX' },
  ];

  const profileIds: Record<string, string> = {};

  for (const cp of compProfiles) {
    const existing = await prisma.compensationProfile.findUnique({
      where: { orgId_code: { orgId, code: cp.code } },
    });
    if (existing) {
      console.log(`  ⏭  CompensationProfile "${cp.code}" already exists — skipped`);
      profileIds[cp.code] = existing.id;
      skipped++;
    } else {
      const p = await prisma.compensationProfile.create({
        data: { orgId, branchId: branch.id, ...cp, active: true },
      });
      console.log(`  ✅ CompensationProfile "${cp.code}" created`);
      profileIds[cp.code] = p.id;
      created++;
    }
  }

  // Seed Employees
  const employees = [
    {
      employeeCode: 'EMP-00001',
      firstName: 'Alice',
      lastName: 'Nakamya',
      phone: '+256700100001',
      email: 'alice.nakamya@nimbus.local',
      hireDate: new Date('2023-03-01'),
      employmentType: 'PERMANENT' as const,
      positionCode: 'HEAD-CHEF',
      profileCode: 'MONTHLY-SENIOR',
    },
    {
      employeeCode: 'EMP-00002',
      firstName: 'Brian',
      lastName: 'Okello',
      phone: '+256700100002',
      email: 'brian.okello@nimbus.local',
      hireDate: new Date('2023-06-15'),
      employmentType: 'PERMANENT' as const,
      positionCode: 'HEAD-WAITER',
      profileCode: 'MONTHLY-MID',
    },
    {
      employeeCode: 'EMP-00003',
      firstName: 'Cissy',
      lastName: 'Apio',
      phone: '+256700100003',
      email: 'cissy.apio@nimbus.local',
      hireDate: new Date('2024-01-10'),
      employmentType: 'TEMPORARY' as const,
      positionCode: 'LINE-COOK',
      profileCode: 'MONTHLY-JUNIOR',
    },
    {
      employeeCode: 'EMP-00004',
      firstName: 'David',
      lastName: 'Ssemakula',
      phone: '+256700100004',
      email: null,
      hireDate: new Date('2024-06-01'),
      employmentType: 'CASUAL' as const,
      positionCode: 'WAITER',
      profileCode: 'DAILY-CASUAL',
    },
  ];

  const employeeIds: Record<string, string> = {};

  for (const emp of employees) {
    const existing = await prisma.employee.findUnique({
      where: { orgId_employeeCode: { orgId, employeeCode: emp.employeeCode } },
    });
    if (existing) {
      console.log(`  ⏭  Employee "${emp.employeeCode}" already exists — skipped`);
      employeeIds[emp.employeeCode] = existing.id;
      skipped++;
    } else {
      const e = await prisma.employee.create({
        data: {
          orgId,
          branchId: branch.id,
          employeeCode: emp.employeeCode,
          firstName: emp.firstName,
          lastName: emp.lastName,
          phone: emp.phone,
          email: emp.email,
          hireDate: emp.hireDate,
          status: 'ACTIVE',
          employmentType: emp.employmentType,
          positionId: positionIds[emp.positionCode] || null,
          compensationProfileId: profileIds[emp.profileCode] || null,
        },
      });
      console.log(`  ✅ Employee "${emp.employeeCode} — ${emp.firstName} ${emp.lastName}" created`);
      employeeIds[emp.employeeCode] = e.id;
      created++;
    }
  }

  // Seed Employment Contracts
  const contracts = [
    {
      contractNumber: 'CTR-00001',
      employeeCode: 'EMP-00001',
      contractStatus: 'ACTIVE' as const,
      startsAt: new Date('2023-03-01'),
      salaryBasis: 'MONTHLY' as const,
      salaryAmount: 5000000,
      termsSummary: 'Permanent head chef, 12-month renewable contract',
    },
    {
      contractNumber: 'CTR-00002',
      employeeCode: 'EMP-00002',
      contractStatus: 'ACTIVE' as const,
      startsAt: new Date('2023-06-15'),
      salaryBasis: 'MONTHLY' as const,
      salaryAmount: 3000000,
      termsSummary: 'Head waiter, indefinite contract',
    },
    {
      contractNumber: 'CTR-00003',
      employeeCode: 'EMP-00003',
      contractStatus: 'DRAFT' as const,
      startsAt: new Date('2024-01-10'),
      endsAt: new Date('2024-07-10'),
      salaryBasis: 'MONTHLY' as const,
      salaryAmount: 1500000,
      termsSummary: 'Temporary line cook, 6-month fixed',
    },
  ];

  for (const ctr of contracts) {
    const existing = await prisma.employmentContract.findUnique({
      where: { orgId_contractNumber: { orgId, contractNumber: ctr.contractNumber } },
    });
    if (existing) {
      console.log(`  ⏭  Contract "${ctr.contractNumber}" already exists — skipped`);
      skipped++;
    } else {
      await prisma.employmentContract.create({
        data: {
          orgId,
          branchId: branch.id,
          employeeId: employeeIds[ctr.employeeCode],
          contractNumber: ctr.contractNumber,
          contractStatus: ctr.contractStatus,
          startsAt: ctr.startsAt,
          endsAt: (ctr as any).endsAt || null,
          salaryBasis: ctr.salaryBasis,
          salaryAmount: ctr.salaryAmount,
          termsSummary: ctr.termsSummary,
          createdById: owner.id,
        },
      });
      console.log(`  ✅ Contract "${ctr.contractNumber}" created`);
      created++;
    }
  }

  return { created, skipped };
}

// ── M24: Attendance + Leave + Shift Swaps Seed ──

async function seedAttendanceData(
  orgId: string,
  branchSlug: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findFirst({
    where: { organizationId: orgId, slug: branchSlug },
  });
  if (!branch) {
    console.log('  ❌ Branch not found — skipping Attendance seed');
    return { created, skipped };
  }

  const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
  if (!owner) {
    console.log('  ❌ Owner user not found — skipping Attendance seed');
    return { created, skipped };
  }

  // Get existing employees
  const employees = await prisma.employee.findMany({ where: { orgId }, take: 4 });
  if (employees.length === 0) {
    console.log('  ❌ No employees found — skipping Attendance seed');
    return { created, skipped };
  }

  // Seed Attendance Policy
  const policyName = 'Default Shift Policy';
  let policy = await prisma.attendancePolicy.findFirst({
    where: { orgId, name: policyName },
  });
  if (policy) {
    console.log(`  ⏭  AttendancePolicy "${policyName}" already exists — skipped`);
    skipped++;
  } else {
    policy = await prisma.attendancePolicy.create({
      data: {
        orgId,
        branchId: branch.id,
        name: policyName,
        graceMinutes: 10,
        autoLateAfterMinutes: 15,
        allowSelfClockOutFix: false,
        active: true,
      },
    });
    console.log(`  ✅ AttendancePolicy "${policyName}" created`);
    created++;
  }

  // Seed Attendance Records (yesterday for first 2 employees)
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  yesterday.setHours(0, 0, 0, 0);

  for (let i = 0; i < Math.min(2, employees.length); i++) {
    const emp = employees[i];
    const existing = await prisma.attendanceRecord.findUnique({
      where: { employeeId_attendanceDate: { employeeId: emp.id, attendanceDate: yesterday } },
    });
    if (existing) {
      console.log(
        `  ⏭  AttendanceRecord for "${emp.employeeCode}" on yesterday already exists — skipped`,
      );
      skipped++;
    } else {
      const clockIn = new Date(yesterday);
      clockIn.setHours(8, i * 5, 0, 0); // 8:00 and 8:05
      const clockOut = new Date(yesterday);
      clockOut.setHours(17, 0, 0, 0);
      await prisma.attendanceRecord.create({
        data: {
          orgId,
          branchId: branch.id,
          employeeId: emp.id,
          userId: owner.id,
          attendanceDate: yesterday,
          clockInAt: clockIn,
          clockOutAt: clockOut,
          status: i === 0 ? 'CLOCKED_OUT' : 'LATE',
          lateMinutes: i === 0 ? 0 : 5,
          policyId: policy.id,
          notes: i === 0 ? 'On time' : 'Arrived 5 minutes after grace',
        },
      });
      console.log(`  ✅ AttendanceRecord for "${emp.employeeCode}" on yesterday created`);
      created++;
    }
  }

  // Seed a Leave Request (employee 3: sick leave, pending)
  if (employees.length >= 3) {
    const emp3 = employees[2];
    const existingLeave = await prisma.leaveRequest.findFirst({
      where: { employeeId: emp3.id, leaveType: 'SICK' },
    });
    if (existingLeave) {
      console.log(`  ⏭  LeaveRequest (SICK) for "${emp3.employeeCode}" already exists — skipped`);
      skipped++;
    } else {
      const nextWeek = new Date();
      nextWeek.setDate(nextWeek.getDate() + 7);
      const nextWeekEnd = new Date(nextWeek);
      nextWeekEnd.setDate(nextWeekEnd.getDate() + 2);
      await prisma.leaveRequest.create({
        data: {
          orgId,
          branchId: branch.id,
          employeeId: emp3.id,
          leaveType: 'SICK',
          startsAt: nextWeek,
          endsAt: nextWeekEnd,
          reason: 'Medical checkup and recovery',
          status: 'PENDING',
          requestedById: owner.id,
        },
      });
      console.log(`  ✅ LeaveRequest (SICK) for "${emp3.employeeCode}" created`);
      created++;
    }
  }

  // Seed a Shift Swap Request (employee 1 wants to swap with employee 2)
  if (employees.length >= 2) {
    const emp1 = employees[0];
    const emp2 = employees[1];
    const swapDate = new Date();
    swapDate.setDate(swapDate.getDate() + 3);
    swapDate.setHours(0, 0, 0, 0);
    const existingSwap = await prisma.shiftSwapRequest.findFirst({
      where: { requesterEmployeeId: emp1.id, targetEmployeeId: emp2.id, shiftDate: swapDate },
    });
    if (existingSwap) {
      console.log(
        `  ⏭  ShiftSwapRequest "${emp1.employeeCode}" ↔ "${emp2.employeeCode}" already exists — skipped`,
      );
      skipped++;
    } else {
      await prisma.shiftSwapRequest.create({
        data: {
          orgId,
          branchId: branch.id,
          requesterEmployeeId: emp1.id,
          targetEmployeeId: emp2.id,
          shiftDate: swapDate,
          reason: 'Family commitment, requesting swap',
          status: 'PENDING',
        },
      });
      console.log(`  ✅ ShiftSwapRequest "${emp1.employeeCode}" ↔ "${emp2.employeeCode}" created`);
      created++;
    }
  }

  return { created, skipped };
}

// ── M25: Scheduling + Templates + Duty Roster Seed Data ──

async function seedWorkforceData(
  orgId: string,
  branchSlug: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  // Find branch
  const branch = await prisma.branch.findFirst({
    where: { organizationId: orgId, slug: branchSlug },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch "${branchSlug}" not found — skipping workforce data`);
    return { created, skipped };
  }

  // Shift Templates
  const templates = [
    {
      code: 'WEEKDAY-AM',
      name: 'Weekday Morning',
      startsAtTime: '06:00',
      endsAtTime: '14:00',
      expectedHeadcount: 3,
    },
    {
      code: 'WEEKDAY-PM',
      name: 'Weekday Evening',
      startsAtTime: '14:00',
      endsAtTime: '22:00',
      expectedHeadcount: 4,
    },
    {
      code: 'WEEKEND-BRU',
      name: 'Weekend Brunch',
      startsAtTime: '08:00',
      endsAtTime: '15:00',
      expectedHeadcount: 5,
    },
    {
      code: 'EVENT-NIGHT',
      name: 'Event Night',
      startsAtTime: '18:00',
      endsAtTime: '02:00',
      expectedHeadcount: 6,
    },
  ];

  for (const t of templates) {
    const existing = await prisma.shiftTemplate.findUnique({
      where: { orgId_code: { orgId, code: t.code } },
    });
    if (existing) {
      console.log(`  ⏭  ShiftTemplate "${t.code}" already exists — skipped`);
      skipped++;
    } else {
      await prisma.shiftTemplate.create({
        data: { orgId, branchId: branch.id, ...t },
      });
      console.log(`  ✅ ShiftTemplate "${t.code}" created`);
      created++;
    }
  }

  // Find employees for assignments
  const employees = await prisma.employee.findMany({
    where: { orgId },
    take: 2,
  });

  // Schedules: 1 DRAFT + 1 PUBLISHED
  const draftName = 'Week 26 Draft';
  const publishedName = 'Week 25 Published';
  const ownerUser = await prisma.user.findFirst({ where: { email: 'owner@demo.local' } });

  const existingDraft = await prisma.schedule.findFirst({ where: { orgId, name: draftName } });
  if (existingDraft) {
    console.log(`  ⏭  Schedule "${draftName}" already exists — skipped`);
    skipped++;
  } else {
    const tmplAm = await prisma.shiftTemplate.findUnique({
      where: { orgId_code: { orgId, code: 'WEEKDAY-AM' } },
    });
    const scheduleData: any = {
      orgId,
      branchId: branch.id,
      name: draftName,
      dateFrom: new Date('2025-06-23'),
      dateTo: new Date('2025-06-29'),
      status: 'DRAFT',
    };
    if (employees.length && tmplAm) {
      scheduleData.assignments = {
        createMany: {
          data: [
            {
              orgId,
              branchId: branch.id,
              shiftTemplateId: tmplAm.id,
              employeeId: employees[0].id,
              shiftDate: new Date('2025-06-23'),
            },
          ],
        },
      };
    }
    await prisma.schedule.create({ data: scheduleData });
    console.log(`  ✅ Schedule "${draftName}" created`);
    created++;
  }

  const existingPublished = await prisma.schedule.findFirst({
    where: { orgId, name: publishedName },
  });
  if (existingPublished) {
    console.log(`  ⏭  Schedule "${publishedName}" already exists — skipped`);
    skipped++;
  } else {
    const tmplPm = await prisma.shiftTemplate.findUnique({
      where: { orgId_code: { orgId, code: 'WEEKDAY-PM' } },
    });
    const pubData: any = {
      orgId,
      branchId: branch.id,
      name: publishedName,
      dateFrom: new Date('2025-06-16'),
      dateTo: new Date('2025-06-22'),
      status: 'PUBLISHED',
      publishedAt: new Date(),
      publishedById: ownerUser?.id,
      version: 2,
    };
    if (employees.length >= 2 && tmplPm) {
      pubData.assignments = {
        createMany: {
          data: [
            {
              orgId,
              branchId: branch.id,
              shiftTemplateId: tmplPm.id,
              employeeId: employees[0].id,
              shiftDate: new Date('2025-06-16'),
            },
            {
              orgId,
              branchId: branch.id,
              shiftTemplateId: tmplPm.id,
              employeeId: employees[1].id,
              shiftDate: new Date('2025-06-16'),
            },
          ],
        },
      };
    }
    await prisma.schedule.create({ data: pubData });
    console.log(`  ✅ Schedule "${publishedName}" created`);
    created++;
  }

  // Coverage Rule
  const ruleName = 'Kitchen Morning Coverage';
  const existingRule = await prisma.coverageRule.findFirst({ where: { orgId, name: ruleName } });
  if (existingRule) {
    console.log(`  ⏭  CoverageRule "${ruleName}" already exists — skipped`);
    skipped++;
  } else {
    await prisma.coverageRule.create({
      data: {
        orgId,
        branchId: branch.id,
        name: ruleName,
        roleKey: 'COOK',
        minimumHeadcount: 2,
        appliesFromTime: '06:00',
        appliesToTime: '14:00',
        status: 'ACTIVE',
        severity: 'HIGH',
      },
    });
    console.log(`  ✅ CoverageRule "${ruleName}" created`);
    created++;
  }

  return { created, skipped };
}

// ── M26: Payroll Seed ──

async function seedPayrollData(
  orgId: string,
  branchCode: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findFirst({
    where: { organizationId: orgId, slug: branchCode },
  });
  if (!branch) {
    console.log('  ⚠  No branch found — skipping payroll seed');
    return { created, skipped };
  }
  const branchId = branch.id;

  const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
  if (!owner) {
    console.log('  ⚠  Owner user not found — skipping payroll seed');
    return { created, skipped };
  }

  // 1) Pay Components
  const componentDefs = [
    {
      code: 'BASIC-SAL',
      name: 'Basic Salary',
      componentType: 'EARNING' as const,
      taxable: true,
      defaultAmount: 0,
    },
    {
      code: 'TRANSPORT',
      name: 'Transport Allowance',
      componentType: 'EARNING' as const,
      taxable: false,
      defaultAmount: 50000,
    },
    {
      code: 'HOUSING',
      name: 'Housing Allowance',
      componentType: 'EARNING' as const,
      taxable: false,
      defaultAmount: 100000,
    },
    {
      code: 'NSSF-EMP',
      name: 'NSSF Employee Contribution',
      componentType: 'DEDUCTION' as const,
      taxable: false,
      defaultAmount: 25000,
    },
    {
      code: 'PAYE',
      name: 'PAYE Tax',
      componentType: 'DEDUCTION' as const,
      taxable: false,
      defaultAmount: 0,
      calculationMethod: 'PAYE_BRACKET',
    },
    {
      code: 'NSSF-ER',
      name: 'NSSF Employer Contribution',
      componentType: 'EMPLOYER_COST' as const,
      taxable: false,
      defaultAmount: 50000,
    },
  ];

  for (const def of componentDefs) {
    const existing = await prisma.payComponent.findUnique({
      where: { orgId_code: { orgId, code: def.code } },
    });
    if (existing) {
      console.log(`  ⏭  PayComponent "${def.code}" exists — skipped`);
      skipped++;
      continue;
    }
    await prisma.payComponent.create({
      data: {
        orgId,
        branchId,
        code: def.code,
        name: def.name,
        componentType: def.componentType,
        taxable: def.taxable,
        defaultAmount: def.defaultAmount,
        calculationMethod: def.calculationMethod,
      },
    });
    console.log(`  ✅ PayComponent "${def.code}" created`);
    created++;
  }

  // 2) Payroll Adjustment (demo bonus for first active employee)
  const firstEmployee = await prisma.employee.findFirst({
    where: { orgId, status: 'ACTIVE' },
  });
  if (firstEmployee) {
    const adjExists = await prisma.payrollAdjustment.findFirst({
      where: { orgId, employeeId: firstEmployee.id, adjustmentType: 'BONUS' },
    });
    if (adjExists) {
      console.log(`  ⏭  Demo PayrollAdjustment exists — skipped`);
      skipped++;
    } else {
      await prisma.payrollAdjustment.create({
        data: {
          orgId,
          branchId,
          employeeId: firstEmployee.id,
          adjustmentType: 'BONUS',
          amount: 100000,
          effectiveDate: new Date(),
          notes: 'Demo performance bonus',
          createdById: owner.id,
        },
      });
      console.log(`  ✅ Demo PayrollAdjustment (BONUS) created`);
      created++;
    }
  }

  return { created, skipped };
}

// ── M27: Staff Insights + Awards + Promotion Suggestions seed ──

async function seedStaffInsightsData(
  orgId: string,
  branchCode: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findFirst({
    where: { organizationId: orgId, slug: branchCode },
  });
  if (!branch) {
    console.log('  ⚠  Branch not found — skipping Staff Insights seed');
    return { created, skipped };
  }
  const branchId = branch.id;

  const org = await prisma.organization.findUnique({ where: { id: orgId } });
  if (!org) return { created, skipped };

  const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
  if (!owner) return { created, skipped };

  // Get first active employee
  const employee = await prisma.employee.findFirst({
    where: { orgId, status: 'ACTIVE' },
  });
  if (!employee) {
    console.log('  ⚠  No active employee found — skipping Staff Insights seed');
    return { created, skipped };
  }

  // 1) Seed a sample insight snapshot
  const periodStart = new Date('2025-03-01');
  const periodEnd = new Date('2025-03-31');
  const existingSnap = await prisma.staffInsightSnapshot.findUnique({
    where: {
      orgId_employeeId_periodStart_periodEnd: {
        orgId,
        employeeId: employee.id,
        periodStart,
        periodEnd,
      },
    },
  });
  if (existingSnap) {
    console.log(`  ⏭  StaffInsightSnapshot for ${employee.employeeCode} exists — skipped`);
    skipped++;
  } else {
    await prisma.staffInsightSnapshot.create({
      data: {
        orgId,
        branchId,
        employeeId: employee.id,
        periodStart,
        periodEnd,
        salesScore: 82.0,
        reliabilityScore: 90.0,
        attendanceScore: 88.0,
        wastageScore: 75.0,
        riskPenalty: 2.0,
        compositeScore: 84.5,
        weights: {
          salesWeight: 25,
          reliabilityWeight: 25,
          attendanceWeight: 25,
          wastageWeight: 15,
          riskPenaltyWeight: 10,
        },
        sourceSummary: { salesCount: 25, lateDays: 1, absentDays: 0, anomalyCount: 1 },
        generatedById: owner.id,
      },
    });
    console.log(`  ✅ StaffInsightSnapshot for ${employee.employeeCode} created`);
    created++;
  }

  // 2) Seed a sample award
  const existingAward = await prisma.staffAward.findFirst({
    where: { orgId, employeeId: employee.id, awardType: 'EMPLOYEE_OF_MONTH' },
  });
  if (existingAward) {
    console.log(`  ⏭  StaffAward for ${employee.employeeCode} exists — skipped`);
    skipped++;
  } else {
    await prisma.staffAward.create({
      data: {
        orgId,
        branchId,
        employeeId: employee.id,
        awardType: 'EMPLOYEE_OF_MONTH',
        periodStart,
        periodEnd,
        title: 'Employee of the Month — March 2025',
        reason: 'Consistently high performance scores and zero absences.',
        createdById: owner.id,
      },
    });
    console.log(`  ✅ StaffAward (EMPLOYEE_OF_MONTH) for ${employee.employeeCode} created`);
    created++;
  }

  // 3) Seed a sample promotion suggestion
  const existingSuggestion = await prisma.promotionSuggestion.findFirst({
    where: { orgId, employeeId: employee.id, periodStart, periodEnd },
  });
  if (existingSuggestion) {
    console.log(`  ⏭  PromotionSuggestion for ${employee.employeeCode} exists — skipped`);
    skipped++;
  } else {
    await prisma.promotionSuggestion.create({
      data: {
        orgId,
        branchId,
        employeeId: employee.id,
        currentPositionId: employee.positionId,
        periodStart,
        periodEnd,
        rationale: {
          compositeScore: 84.5,
          threshold: 70,
          recommendation: 'High performer — consider for promotion',
        },
        generatedById: owner.id,
      },
    });
    console.log(`  ✅ PromotionSuggestion for ${employee.employeeCode} created`);
    created++;
  }

  return { created, skipped };
}

// ── M28: Accounting Foundation ──

async function seedAccountingFoundationData(
  orgId: string,
  branchCode: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const branch = await prisma.branch.findFirst({
    where: { organizationId: orgId, slug: branchCode },
  });
  if (!branch) {
    console.log('  ⚠  Branch not found — skipping Accounting Foundation seed');
    return { created, skipped };
  }
  const branchId = branch.id;

  // System COA accounts
  const SYSTEM_ACCOUNTS = [
    { code: '1000', name: 'Cash on Hand', accountType: 'ASSET' as const },
    { code: '1010', name: 'Bank Account', accountType: 'ASSET' as const },
    { code: '1200', name: 'Inventory', accountType: 'ASSET' as const },
    { code: '1300', name: 'Accounts Receivable', accountType: 'ASSET' as const },
    { code: '2000', name: 'Accounts Payable', accountType: 'LIABILITY' as const },
    { code: '2100', name: 'Deposit Liability', accountType: 'LIABILITY' as const },
    { code: '2200', name: 'Output Tax Payable', accountType: 'LIABILITY' as const },
    { code: '2300', name: 'Payroll Payable', accountType: 'LIABILITY' as const },
    { code: '3000', name: 'Owner Equity', accountType: 'EQUITY' as const },
    { code: '4000', name: 'Sales Revenue', accountType: 'REVENUE' as const },
    { code: '5000', name: 'Cost of Goods Sold', accountType: 'EXPENSE' as const },
    { code: '5100', name: 'Discounts Given', accountType: 'EXPENSE' as const },
    { code: '5200', name: 'Input Tax Recoverable', accountType: 'ASSET' as const },
  ];

  for (const acct of SYSTEM_ACCOUNTS) {
    const existing = await prisma.account.findUnique({
      where: { orgId_code: { orgId, code: acct.code } },
    });
    if (existing) {
      console.log(`  ⏭  Account ${acct.code} exists — skipped`);
      skipped++;
    } else {
      await prisma.account.create({
        data: {
          orgId,
          branchId,
          code: acct.code,
          name: acct.name,
          accountType: acct.accountType,
          systemManaged: true,
          allowManualPosting: false,
        },
      });
      console.log(`  ✅ Account ${acct.code} (${acct.name}) created`);
      created++;
    }
  }

  // Cost center
  const existingCC = await prisma.costCenter.findUnique({
    where: { orgId_code: { orgId, code: 'CC-KITCHEN' } },
  });
  if (existingCC) {
    console.log('  ⏭  CostCenter CC-KITCHEN exists — skipped');
    skipped++;
  } else {
    await prisma.costCenter.create({
      data: {
        orgId,
        branchId,
        code: 'CC-KITCHEN',
        name: 'Kitchen Operations',
        description: 'Primary kitchen cost center',
      },
    });
    console.log('  ✅ CostCenter CC-KITCHEN created');
    created++;
  }

  // Fiscal period (current quarter)
  const now = new Date();
  const qStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
  const qEnd = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3 + 3, 0, 23, 59, 59);
  const periodName = `FY${qStart.getFullYear()}-Q${Math.floor(qStart.getMonth() / 3) + 1}`;

  const existingPeriod = await prisma.fiscalPeriod.findFirst({
    where: { orgId, name: periodName },
  });
  if (existingPeriod) {
    console.log(`  ⏭  FiscalPeriod ${periodName} exists — skipped`);
    skipped++;
  } else {
    const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
    await prisma.fiscalPeriod.create({
      data: {
        orgId,
        name: periodName,
        startsAt: qStart,
        endsAt: qEnd,
        status: 'OPEN',
        openedAt: new Date(),
        openedById: owner?.id,
      },
    });
    console.log(`  ✅ FiscalPeriod ${periodName} created (OPEN)`);
    created++;
  }

  // Posting source maps
  const SOURCE_MAPS = [
    { sourceKey: 'ORDER_REVENUE', description: 'Revenue from POS orders' },
    { sourceKey: 'PAYMENT_RECEIVED', description: 'Cash/card payments received' },
    { sourceKey: 'REFUND_ISSUED', description: 'Refunds issued to customers' },
    { sourceKey: 'INVENTORY_PURCHASE', description: 'Inventory stock purchases' },
    { sourceKey: 'PAYROLL_EXPENSE', description: 'Payroll run disbursements' },
    { sourceKey: 'DEPOSIT_COLLECTED', description: 'Reservation deposits collected' },
  ];

  // Get account IDs for posting maps
  const revenueAcct = await prisma.account.findUnique({ where: { orgId_code: { orgId, code: '4000' } } });
  const cashAcct = await prisma.account.findUnique({ where: { orgId_code: { orgId, code: '1000' } } });
  const cogsAcct = await prisma.account.findUnique({ where: { orgId_code: { orgId, code: '5000' } } });
  const inventoryAcct = await prisma.account.findUnique({ where: { orgId_code: { orgId, code: '1200' } } });
  const payrollAcct = await prisma.account.findUnique({ where: { orgId_code: { orgId, code: '2300' } } });
  const depositAcct = await prisma.account.findUnique({ where: { orgId_code: { orgId, code: '2100' } } });

  const sourceMapDefaults: Record<string, { debit?: string; credit?: string }> = {
    ORDER_REVENUE: { debit: cashAcct?.id, credit: revenueAcct?.id },
    PAYMENT_RECEIVED: { debit: cashAcct?.id, credit: revenueAcct?.id },
    REFUND_ISSUED: { debit: revenueAcct?.id, credit: cashAcct?.id },
    INVENTORY_PURCHASE: { debit: inventoryAcct?.id, credit: cashAcct?.id },
    PAYROLL_EXPENSE: { debit: payrollAcct?.id, credit: cashAcct?.id },
    DEPOSIT_COLLECTED: { debit: cashAcct?.id, credit: depositAcct?.id },
  };

  for (const sm of SOURCE_MAPS) {
    const existing = await prisma.postingSourceMap.findUnique({
      where: { orgId_sourceKey: { orgId, sourceKey: sm.sourceKey } },
    });
    if (existing) {
      console.log(`  ⏭  PostingSourceMap ${sm.sourceKey} exists — skipped`);
      skipped++;
    } else {
      const defaults = sourceMapDefaults[sm.sourceKey] || {};
      await prisma.postingSourceMap.create({
        data: {
          orgId,
          sourceKey: sm.sourceKey,
          debitAccountId: defaults.debit,
          creditAccountId: defaults.credit,
          notes: sm.description,
        },
      });
      console.log(`  ✅ PostingSourceMap ${sm.sourceKey} created`);
      created++;
    }
  }

  // Tax ledger config
  const existingTaxConfig = await prisma.taxLedgerConfig.findFirst({
    where: { orgId, active: true },
  });
  if (existingTaxConfig) {
    console.log('  ⏭  TaxLedgerConfig exists — skipped');
    skipped++;
  } else {
    const outputTaxAcct = await prisma.account.findUnique({ where: { orgId_code: { orgId, code: '2200' } } });
    const inputTaxAcct = await prisma.account.findUnique({ where: { orgId_code: { orgId, code: '5200' } } });
    const discountAcct = await prisma.account.findUnique({ where: { orgId_code: { orgId, code: '5100' } } });

    await prisma.taxLedgerConfig.create({
      data: {
        orgId,
        outputTaxAccountId: outputTaxAcct?.id,
        inputTaxAccountId: inputTaxAcct?.id,
        discountAccountId: discountAcct?.id,
        depositLiabilityAccountId: depositAcct?.id,
        payrollPayableAccountId: payrollAcct?.id,
        active: true,
      },
    });
    console.log('  ✅ TaxLedgerConfig created');
    created++;
  }

  return { created, skipped };
}

// ── M29: General Ledger Seed Data ──

async function seedLedgerData(
  orgId: string,
  _branchLabel: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  // Find the branch
  const branch = await prisma.branch.findFirst({ where: { organizationId: orgId } });
  if (!branch) {
    console.log('  ⏭  No branch found — skipping ledger seed');
    return { created, skipped };
  }

  // Find owner user for postedById
  const owner = await prisma.user.findFirst({
    where: { email: 'owner@demo.local' },
  });
  if (!owner) {
    console.log('  ⏭  No owner user found — skipping ledger seed');
    return { created, skipped };
  }

  // Find two accounts for journal lines
  const accounts = await prisma.account.findMany({
    where: { orgId, status: 'ACTIVE' },
    take: 4,
  });
  if (accounts.length < 2) {
    console.log('  ⏭  Not enough active accounts — skipping ledger seed');
    return { created, skipped };
  }

  // Find open fiscal period
  const period = await prisma.fiscalPeriod.findFirst({
    where: { orgId, status: 'OPEN' },
  });

  // 1) Sample opening balance journal
  const existingJournal = await prisma.journalEntry.findFirst({
    where: { orgId, reference: 'SEED-Opening-Balance' },
  });
  if (!existingJournal) {
    const journal = await prisma.journalEntry.create({
      data: {
        orgId,
        branchId: branch.id,
        journalNumber: 'JNL-000001',
        journalDate: new Date('2024-01-01'),
        status: 'POSTED',
        reference: 'SEED-Opening-Balance',
        description: 'Opening balance — seeded demo entry',
        fiscalPeriodId: period?.id || null,
        totalDebit: 10000.0,
        totalCredit: 10000.0,
        postedAt: new Date(),
        postedById: owner.id,
        lines: {
          create: [
            {
              orgId,
              accountId: accounts[0].id,
              direction: 'DEBIT',
              amount: 10000.0,
              description: 'Opening cash balance',
            },
            {
              orgId,
              accountId: accounts[1].id,
              direction: 'CREDIT',
              amount: 10000.0,
              description: 'Opening equity',
            },
          ],
        },
      },
    });
    console.log(`  ✅ Journal "${journal.journalNumber}" (Opening Balance) created`);
    created++;
  } else {
    console.log('  ⏭  Opening balance journal already exists — skipped');
    skipped++;
  }

  // 2) Sample posting run (demonstrating engine flow)
  const existingRun = await prisma.postingRun.findFirst({
    where: { orgId, runKey: 'ORDER_REVENUE:seed-demo-001' },
  });
  if (!existingRun) {
    const journalForRun = await prisma.journalEntry.create({
      data: {
        orgId,
        branchId: branch.id,
        journalNumber: 'JNL-000002',
        journalDate: new Date(),
        status: 'POSTED',
        sourceKey: 'ORDER_REVENUE',
        sourceDocumentId: 'seed-demo-001',
        description: 'Auto-posted from ORDER_REVENUE / seed-demo-001',
        totalDebit: 150.0,
        totalCredit: 150.0,
        postedAt: new Date(),
        postedById: owner.id,
        lines: {
          create: [
            {
              orgId,
              accountId: accounts[0].id,
              direction: 'DEBIT',
              amount: 150.0,
              description: 'ORDER_REVENUE debit',
            },
            {
              orgId,
              accountId: accounts[1].id,
              direction: 'CREDIT',
              amount: 150.0,
              description: 'ORDER_REVENUE credit',
            },
          ],
        },
      },
    });

    await prisma.postingRun.create({
      data: {
        orgId,
        branchId: branch.id,
        sourceKey: 'ORDER_REVENUE',
        sourceDocumentId: 'seed-demo-001',
        status: 'SUCCEEDED',
        runKey: 'ORDER_REVENUE:seed-demo-001',
        journalEntryId: journalForRun.id,
        finishedAt: new Date(),
      },
    });
    console.log('  ✅ PostingRun (ORDER_REVENUE / SUCCEEDED) created');
    created++;
  } else {
    console.log('  ⏭  Demo posting run already exists — skipped');
    skipped++;
  }

  // 3) Sample posting error
  const existingError = await prisma.postingError.findFirst({
    where: { orgId, sourceKey: 'SEED_UNKNOWN_KEY' },
  });
  if (!existingError) {
    const failedRun = await prisma.postingRun.create({
      data: {
        orgId,
        branchId: branch.id,
        sourceKey: 'SEED_UNKNOWN_KEY',
        status: 'FAILED',
        runKey: 'SEED_UNKNOWN_KEY:manual',
        errorCount: 1,
        finishedAt: new Date(),
      },
    });

    await prisma.postingError.create({
      data: {
        orgId,
        branchId: branch.id,
        postingRunId: failedRun.id,
        sourceKey: 'SEED_UNKNOWN_KEY',
        status: 'OPEN',
        code: 'POSTING_FAILED',
        message: 'No active posting source map found for key: SEED_UNKNOWN_KEY',
        details: { note: 'Sample seed posting error for demo' },
      },
    });
    console.log('  ✅ PostingError (SEED_UNKNOWN_KEY / OPEN) created');
    created++;
  } else {
    console.log('  ⏭  Demo posting error already exists — skipped');
    skipped++;
  }

  return { created, skipped };
}

// ── M40: Alerts + Digests + Real-Time Owner Views ──

async function seedAlertsData(
  _orgId: string,
  branchCode: string,
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  // M40 deliberately resolves the org through owner@demo.local's first ACTIVE
  // membership so that seeded alerts/channels/digests live in the SAME org
  // that AlertsService.resolveOrgContext() resolves at request time.
  const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
  if (!owner) {
    console.log(`  ⚠️  owner@demo.local not found — skipping alerts seed`);
    return { created, skipped };
  }
  const ownerMembership = await prisma.membership.findFirst({
    where: { userId: owner.id, status: 'ACTIVE' },
    orderBy: { createdAt: 'asc' },
  });
  if (!ownerMembership) {
    console.log(`  ⚠️  owner@demo.local has no ACTIVE membership — skipping alerts seed`);
    return { created, skipped };
  }
  const orgId = ownerMembership.organizationId;

  const branch = await prisma.branch.findFirst({
    where: { organizationId: orgId, code: branchCode },
  });
  if (!branch) {
    console.log(`  ⚠️  Branch ${branchCode} not found — skipping alerts seed`);
    return { created, skipped };
  }

  // 1) Channels
  const CHANNELS: Array<{
    code: string;
    name: string;
    type: 'EMAIL' | 'SMS' | 'SLACK';
    config: Record<string, unknown>;
  }> = [
      {
        code: 'email-owner',
        name: 'Owner email',
        type: 'EMAIL',
        config: { to: 'owner@demo.local' },
      },
      {
        code: 'sms-manager',
        name: 'Manager SMS',
        type: 'SMS',
        config: { to: '+15555550199' },
      },
      {
        code: 'slack-ops',
        name: 'Ops Slack channel',
        type: 'SLACK',
        config: { channel: '#nimbus-ops' },
      },
    ];

  const channelByCode = new Map<string, { id: string; type: string }>();
  for (const ch of CHANNELS) {
    const existing = await prisma.alertChannel.findUnique({
      where: { orgId_code: { orgId, code: ch.code } },
    });
    if (existing) {
      channelByCode.set(ch.code, { id: existing.id, type: existing.type });
      console.log(`  ⏭  AlertChannel ${ch.code} exists — skipped`);
      skipped++;
      continue;
    }
    const row = await prisma.alertChannel.create({
      data: {
        orgId,
        code: ch.code,
        name: ch.name,
        type: ch.type as any,
        status: 'ACTIVE',
        config: ch.config as any,
      },
    });
    channelByCode.set(ch.code, { id: row.id, type: row.type });
    console.log(`  ✅ AlertChannel ${ch.code} (${ch.type}) created`);
    created++;
  }

  // 2) Rules — covers low-stock, cash variance, booking reminder, owner SaaS billing
  const RULES: Array<{
    code: string;
    name: string;
    type:
    | 'LOW_STOCK'
    | 'CASH_VARIANCE'
    | 'BOOKING_REMINDER'
    | 'BILLING_PAYMENT_FAILURE'
    | 'OVERDUE_VENDOR_BILL'
    | 'SHIFT_NOT_CLOSED';
    severity: 'INFO' | 'WARNING' | 'CRITICAL';
    alertCategory: 'OPERATIONAL_IMMEDIATE' | 'OWNER_FINANCE' | 'BOOKING_EVENT' | 'TECHNICAL_INTEGRATION';
    channelIntent: 'MOBILE_SMS' | 'EMAIL_DIGEST' | 'SLACK_WEBHOOK' | 'ALL_CHANNELS';
    branchScoped?: boolean;
    thresholdConfig?: Record<string, unknown>;
    channelCodes: string[];
  }> = [
      {
        code: 'low-stock-default',
        name: 'Low stock — default reorder threshold',
        type: 'LOW_STOCK',
        severity: 'WARNING',
        alertCategory: 'OPERATIONAL_IMMEDIATE',
        channelIntent: 'MOBILE_SMS',
        branchScoped: true,
        thresholdConfig: { mode: 'reorder-level' },
        channelCodes: ['email-owner', 'slack-ops'],
      },
      {
        code: 'cash-variance-default',
        name: 'Cash variance ≥ $20 on shift close',
        type: 'CASH_VARIANCE',
        severity: 'CRITICAL',
        alertCategory: 'OPERATIONAL_IMMEDIATE',
        channelIntent: 'ALL_CHANNELS',
        branchScoped: true,
        thresholdConfig: { absVariance: 20 },
        channelCodes: ['email-owner', 'sms-manager', 'slack-ops'],
      },
      {
        code: 'booking-reminder-24h',
        name: 'Reservation reminder — next 24h',
        type: 'BOOKING_REMINDER',
        severity: 'INFO',
        alertCategory: 'BOOKING_EVENT',
        channelIntent: 'EMAIL_DIGEST',
        branchScoped: true,
        thresholdConfig: { windowMinutes: 60 * 24 },
        channelCodes: ['email-owner'],
      },
      {
        code: 'billing-payment-failure-saas',
        name: 'Owner SaaS billing payment failure',
        type: 'BILLING_PAYMENT_FAILURE',
        severity: 'CRITICAL',
        alertCategory: 'OWNER_FINANCE',
        channelIntent: 'ALL_CHANNELS',
        thresholdConfig: { statuses: ['PAST_DUE', 'GRACE_PERIOD'] },
        channelCodes: ['email-owner', 'sms-manager', 'slack-ops'],
      },
      {
        code: 'overdue-vendor-bill',
        name: 'Overdue vendor bills',
        type: 'OVERDUE_VENDOR_BILL',
        severity: 'WARNING',
        alertCategory: 'OWNER_FINANCE',
        channelIntent: 'EMAIL_DIGEST',
        thresholdConfig: { daysOverdue: 0 },
        channelCodes: ['email-owner'],
      },
      {
        code: 'shift-not-closed-16h',
        name: 'Shift open over 16 hours',
        type: 'SHIFT_NOT_CLOSED',
        severity: 'WARNING',
        alertCategory: 'OPERATIONAL_IMMEDIATE',
        channelIntent: 'SLACK_WEBHOOK',
        branchScoped: true,
        thresholdConfig: { olderThanHours: 16 },
        channelCodes: ['slack-ops'],
      },
    ];

  const ruleByCode = new Map<string, { id: string; severity: string; type: string }>();
  for (const r of RULES) {
    const existing = await prisma.alertRule.findUnique({
      where: { orgId_code: { orgId, code: r.code } },
    });
    if (existing) {
      ruleByCode.set(r.code, { id: existing.id, severity: existing.severity, type: existing.type });
      console.log(`  ⏭  AlertRule ${r.code} exists — skipped`);
      skipped++;
      continue;
    }
    const sourceModule = (() => {
      switch (r.type) {
        case 'LOW_STOCK':
          return 'inventory';
        case 'CASH_VARIANCE':
        case 'SHIFT_NOT_CLOSED':
          return 'shifts';
        case 'BOOKING_REMINDER':
          return 'reservations';
        case 'BILLING_PAYMENT_FAILURE':
          return 'billing';
        case 'OVERDUE_VENDOR_BILL':
          return 'accounts-payable';
      }
    })();
    const row = await prisma.alertRule.create({
      data: {
        orgId,
        branchId: r.branchScoped ? branch.id : null,
        code: r.code,
        name: r.name,
        type: r.type as any,
        severity: r.severity as any,
        status: 'ACTIVE',
        sourceModule: sourceModule!,
        alertCategory: r.alertCategory as any,
        channelIntent: r.channelIntent as any,
        thresholdConfig: (r.thresholdConfig ?? {}) as any,
        channelCodes: r.channelCodes,
        escalationConfig: {} as any,
      },
    });
    ruleByCode.set(r.code, { id: row.id, severity: row.severity, type: row.type });
    console.log(`  ✅ AlertRule ${r.code} (${r.type}) created`);
    created++;
  }

  // 3) Daily owner digest schedule
  const DIGEST_CODE = 'daily-owner-summary';
  const existingDigest = await prisma.digestSchedule.findUnique({
    where: { orgId_code: { orgId, code: DIGEST_CODE } },
  });
  if (!existingDigest) {
    await prisma.digestSchedule.create({
      data: {
        orgId,
        code: DIGEST_CODE,
        name: 'Daily Owner Summary',
        description:
          'Aggregates low-stock, cash-variance, upcoming reservations, ' +
          'billing risk, and overdue vendor bills.',
        digestType: 'owner-daily',
        frequency: 'DAILY',
        hourLocal: 7,
        timezone: 'UTC',
        channelCodes: ['email-owner', 'slack-ops'],
        status: 'ACTIVE',
        nextRunAt: (() => {
          const n = new Date();
          n.setUTCMinutes(0, 0, 0);
          n.setUTCHours(7);
          if (n.getTime() <= Date.now()) n.setUTCDate(n.getUTCDate() + 1);
          return n;
        })(),
      },
    });
    console.log(`  ✅ DigestSchedule ${DIGEST_CODE} (DAILY) created`);
    created++;
  } else {
    console.log(`  ⏭  DigestSchedule ${DIGEST_CODE} exists — skipped`);
    skipped++;
  }

  // 4) Representative deliveries — one SENT, one FAILED retryable, one RETRY_EXHAUSTED
  const lowStockRule = ruleByCode.get('low-stock-default');
  const cashRule = ruleByCode.get('cash-variance-default');
  const billingRule = ruleByCode.get('billing-payment-failure-saas');
  const emailCh = channelByCode.get('email-owner');
  const slackCh = channelByCode.get('slack-ops');
  const smsCh = channelByCode.get('sms-manager');

  const DELIVERIES: Array<{
    dedupeKey: string;
    ruleId: string | null;
    channelId: string;
    alertType: string;
    severity: string;
    status: 'SENT' | 'RETRY_SCHEDULED' | 'RETRY_EXHAUSTED' | 'FAILED';
    attemptCount: number;
    failureReason?: string;
    lastError?: string;
    sentAt?: Date | null;
  }> = [];

  if (lowStockRule && emailCh) {
    DELIVERIES.push({
      dedupeKey: 'seed-m40-low-stock-sent',
      ruleId: lowStockRule.id,
      channelId: emailCh.id,
      alertType: 'LOW_STOCK',
      severity: 'WARNING',
      status: 'SENT',
      attemptCount: 1,
      sentAt: new Date(Date.now() - 60 * 60 * 1000),
    });
  }
  if (cashRule && slackCh) {
    DELIVERIES.push({
      dedupeKey: 'seed-m40-cash-variance-retry',
      ruleId: cashRule.id,
      channelId: slackCh.id,
      alertType: 'CASH_VARIANCE',
      severity: 'CRITICAL',
      status: 'RETRY_SCHEDULED',
      attemptCount: 1,
      failureReason: 'SLACK_DISPATCH_ERROR',
      lastError: 'Simulated transient slack 503',
    });
  }
  if (billingRule && smsCh) {
    DELIVERIES.push({
      dedupeKey: 'seed-m40-billing-failed',
      ruleId: billingRule.id,
      channelId: smsCh.id,
      alertType: 'BILLING_PAYMENT_FAILURE',
      severity: 'CRITICAL',
      status: 'RETRY_EXHAUSTED',
      attemptCount: 3,
      failureReason: 'BAD_RECIPIENT',
      lastError: 'SMS provider rejected number after 3 attempts',
    });
  }

  for (const d of DELIVERIES) {
    const existing = await prisma.alertDelivery.findFirst({
      where: { orgId, dedupeKey: d.dedupeKey, channelId: d.channelId },
    });
    if (existing) {
      console.log(`  ⏭  AlertDelivery ${d.dedupeKey} exists — skipped`);
      skipped++;
      continue;
    }
    await prisma.alertDelivery.create({
      data: {
        orgId,
        ruleId: d.ruleId,
        channelId: d.channelId,
        alertType: d.alertType as any,
        severity: d.severity as any,
        status: d.status as any,
        attemptCount: d.attemptCount,
        maxAttempts: 3,
        payload: {
          title: `Seed: ${d.alertType}`,
          message: 'Deterministic seed delivery for M40 demos',
          severity: d.severity,
          alertType: d.alertType,
        } as any,
        lastError: d.lastError ?? null,
        failureReason: d.failureReason ?? null,
        dedupeKey: d.dedupeKey,
        sentAt: d.sentAt ?? null,
        nextRetryAt:
          d.status === 'RETRY_SCHEDULED'
            ? new Date(Date.now() + 5 * 60 * 1000)
            : null,
        isTest: false,
        triggeredById: owner?.id ?? null,
      },
    });
    console.log(`  ✅ AlertDelivery ${d.dedupeKey} (${d.status}) created`);
    created++;
  }

  // 5) A handful of OwnerLiveEvents to seed the live feed
  const LIVE_EVENTS: Array<{
    type:
    | 'LOW_STOCK'
    | 'CASH_VARIANCE'
    | 'BOOKING_REMINDER'
    | 'BILLING_PAYMENT_FAILURE'
    | 'INFO';
    severity: 'INFO' | 'WARNING' | 'CRITICAL';
    title: string;
    message: string;
    sourceModule: string;
    sourceRef: string;
  }> = [
      {
        type: 'INFO',
        severity: 'INFO',
        title: 'Owner live feed initialised',
        message: 'Seed bootstrap event — confirms feed plumbing.',
        sourceModule: 'alerts',
        sourceRef: 'seed:bootstrap',
      },
      {
        type: 'LOW_STOCK',
        severity: 'WARNING',
        title: 'Seed: low stock signal',
        message: 'Demo low-stock event surfaced on the owner feed.',
        sourceModule: 'inventory',
        sourceRef: 'seed:low-stock-demo',
      },
      {
        type: 'BILLING_PAYMENT_FAILURE',
        severity: 'CRITICAL',
        title: 'Seed: SaaS billing payment risk',
        message: 'Owner SaaS billing demo signal (PAST_DUE).',
        sourceModule: 'billing',
        sourceRef: 'seed:billing-past-due',
      },
    ];
  for (const ev of LIVE_EVENTS) {
    const existing = await prisma.ownerLiveEvent.findFirst({
      where: { orgId, sourceRef: ev.sourceRef },
    });
    if (existing) {
      console.log(`  ⏭  OwnerLiveEvent ${ev.sourceRef} exists — skipped`);
      skipped++;
      continue;
    }
    await prisma.ownerLiveEvent.create({
      data: {
        orgId,
        branchId: branch.id,
        type: ev.type as any,
        severity: ev.severity as any,
        title: ev.title,
        message: ev.message,
        sourceModule: ev.sourceModule,
        sourceRef: ev.sourceRef,
        payload: {} as any,
      },
    });
    console.log(`  ✅ OwnerLiveEvent ${ev.sourceRef} (${ev.type}) created`);
    created++;
  }

  return { created, skipped };
}

// ─────────────────────────────────────────────────────────────
// M41 — Reliability Layer (Idempotency + Sync Jobs + Conflicts)
// ─────────────────────────────────────────────────────────────

async function seedReliabilityData(): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
  if (!owner) {
    console.log('  ⚠️  owner@demo.local not found — skipping reliability seed');
    return { created, skipped };
  }
  const ownerMembership = await prisma.membership.findFirst({
    where: { userId: owner.id, status: 'ACTIVE' },
    orderBy: { createdAt: 'asc' },
  });
  if (!ownerMembership) {
    console.log('  ⚠️  owner@demo.local has no ACTIVE membership — skipping reliability seed');
    return { created, skipped };
  }
  const orgId = ownerMembership.organizationId;

  // 1) Sample successful idempotency key
  const sampleKey = 'seed-m41-payment-intent-001';
  const existingIdem = await prisma.idempotencyKey.findUnique({
    where: {
      scope_key_routeMethod_routePath: {
        scope: 'payment-intent',
        key: sampleKey,
        routeMethod: 'POST',
        routePath: '/api/payments/intents',
      },
    },
  });
  if (!existingIdem) {
    await prisma.idempotencyKey.create({
      data: {
        orgId,
        actorUserId: owner.id,
        scope: 'payment-intent',
        key: sampleKey,
        routeMethod: 'POST',
        routePath: '/api/payments/intents',
        requestHash: 'seed-fingerprint-001',
        status: 'SUCCEEDED',
        statusCode: 200,
        responseBody: { ok: true, intentId: 'seed-intent-001' } as any,
        responseRef: 'PaymentIntent:seed-intent-001',
        completedAt: new Date(),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    console.log(`  ✅ IdempotencyKey ${sampleKey} (SUCCEEDED) created`);
    created++;
  } else {
    console.log(`  ⏭  IdempotencyKey ${sampleKey} already exists — skipped`);
    skipped++;
  }

  // 2) Successful generic-replay sync job
  const succeededCmid = 'seed-m41-cmid-success-001';
  const existingSucceeded = await prisma.syncJob.findUnique({
    where: { orgId_clientMutationId: { orgId, clientMutationId: succeededCmid } },
  });
  if (!existingSucceeded) {
    await prisma.syncJob.create({
      data: {
        orgId,
        actorUserId: owner.id,
        type: 'GENERIC_REPLAY',
        status: 'SUCCEEDED',
        origin: 'OFFLINE_CLIENT',
        clientMutationId: succeededCmid,
        idempotencyKey: 'seed-m41-replay-key-001',
        requestBody: { sample: 'echo' } as any,
        intentSummary: 'Seed generic replay (succeeded)',
        capturedAt: new Date(Date.now() - 60 * 60 * 1000),
        attemptCount: 1,
        completedAt: new Date(),
        resultRef: 'GenericReplay:seed-001',
        resultSummary: { echoed: true, receivedKeys: ['sample'] } as any,
      },
    });
    console.log(`  ✅ SyncJob ${succeededCmid} (SUCCEEDED) created`);
    created++;
  } else {
    skipped++;
  }

  // 3) Retryable sync job (still pending)
  const retryableCmid = 'seed-m41-cmid-retry-001';
  const existingRetryable = await prisma.syncJob.findUnique({
    where: { orgId_clientMutationId: { orgId, clientMutationId: retryableCmid } },
  });
  if (!existingRetryable) {
    await prisma.syncJob.create({
      data: {
        orgId,
        actorUserId: owner.id,
        type: 'PAYMENT_CAPTURE',
        status: 'RETRYABLE',
        origin: 'SERVICE_WORKER',
        clientMutationId: retryableCmid,
        idempotencyKey: 'seed-m41-retry-key-001',
        routeMethod: 'POST',
        routePath: '/api/payments/intents/seed-intent-002/capture',
        requestBody: { amount: '50.00' } as any,
        intentSummary: 'Capture pending — connectivity flapped',
        capturedAt: new Date(Date.now() - 30 * 60 * 1000),
        attemptCount: 2,
        lastAttemptAt: new Date(Date.now() - 5 * 60 * 1000),
        nextRetryAt: new Date(Date.now() + 4 * 60 * 1000),
        lastError: 'Upstream timed out — will retry',
        failureReason: 'UPSTREAM_TIMEOUT',
      },
    });
    console.log(`  ✅ SyncJob ${retryableCmid} (RETRYABLE) created`);
    created++;
  } else {
    skipped++;
  }

  // 4) Conflict sync job + open conflict
  const conflictCmid = 'seed-m41-cmid-conflict-001';
  let conflictJob = await prisma.syncJob.findUnique({
    where: { orgId_clientMutationId: { orgId, clientMutationId: conflictCmid } },
  });
  if (!conflictJob) {
    conflictJob = await prisma.syncJob.create({
      data: {
        orgId,
        actorUserId: owner.id,
        type: 'RESERVATION_CONFIRM',
        status: 'CONFLICT',
        origin: 'OFFLINE_CLIENT',
        clientMutationId: conflictCmid,
        requestBody: { reservationId: 'seed-resv-001', confirmedAt: new Date().toISOString() } as any,
        intentSummary: 'Confirm reservation after offline window',
        capturedAt: new Date(Date.now() - 90 * 60 * 1000),
        attemptCount: 1,
        completedAt: new Date(),
        lastError: 'Reservation already cancelled by host',
        failureReason: 'STATE_TRANSITION_INVALID',
      },
    });
    console.log(`  ✅ SyncJob ${conflictCmid} (CONFLICT) created`);
    created++;
  } else {
    skipped++;
  }

  const existingConflict = await prisma.syncConflict.findFirst({
    where: { jobId: conflictJob.id, status: 'OPEN' },
  });
  if (!existingConflict) {
    await prisma.syncConflict.create({
      data: {
        orgId,
        jobId: conflictJob.id,
        type: 'RESERVATION_CONFIRM',
        status: 'OPEN',
        targetEntity: 'Reservation',
        targetEntityId: 'seed-resv-001',
        clientPayload: { confirmedAt: new Date().toISOString() } as any,
        serverState: { status: 'CANCELLED', cancelledAt: new Date(Date.now() - 60 * 60 * 1000).toISOString() } as any,
        diffSummary: 'Client tried CONFIRM; server has CANCELLED',
        reason: 'STATE_TRANSITION_INVALID',
      },
    });
    console.log(`  ✅ SyncConflict for ${conflictCmid} created`);
    created++;
  } else {
    skipped++;
  }

  return { created, skipped };
}

// ── M42: Feature Flags + Maintenance Windows + Training Mode ──

async function seedControlPlaneData(): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  const owner = await prisma.user.findUnique({ where: { email: 'owner@demo.local' } });
  if (!owner) {
    console.log('  ⚠️  owner@demo.local not found — skipping control-plane seed');
    return { created, skipped };
  }
  const ownerMembership = await prisma.membership.findFirst({
    where: { userId: owner.id, status: 'ACTIVE' },
    orderBy: { createdAt: 'asc' },
  });
  if (!ownerMembership) {
    console.log('  ⚠️  owner@demo.local has no ACTIVE membership — skipping control-plane seed');
    return { created, skipped };
  }
  const orgId = ownerMembership.organizationId;

  // 1) Feature flags (5 representative)
  const flagDefs: Array<{
    key: string;
    name: string;
    description: string;
    status: 'ENABLED' | 'DISABLED';
    rolloutPercent: number;
  }> = [
      { key: 'alerts_owner_live_beta', name: 'Owner Live Feed (Beta)', description: 'Beta toggle for the owner real-time live feed.', status: 'ENABLED', rolloutPercent: 100 },
      { key: 'public_booking_beta', name: 'Public Booking (Beta)', description: 'Public-facing booking commerce surface.', status: 'DISABLED', rolloutPercent: 0 },
      { key: 'franchise_analytics_beta', name: 'Franchise Analytics (Beta)', description: 'Cross-branch franchise analytics dashboards.', status: 'ENABLED', rolloutPercent: 50 },
      { key: 'training_mode_enabled', name: 'Training Mode', description: 'Org-level switch enabling sandboxed training sessions.', status: 'ENABLED', rolloutPercent: 100 },
      { key: 'maintenance_write_blocking_enabled', name: 'Maintenance Write-Blocking', description: 'Org-level switch enabling BLOCK_WRITES maintenance windows.', status: 'ENABLED', rolloutPercent: 100 },
    ];
  for (const f of flagDefs) {
    const existing = await prisma.featureFlag.findFirst({
      where: { scope: 'ORG', key: f.key, orgId, branchId: null },
    });
    if (existing) {
      skipped++;
      continue;
    }
    await prisma.featureFlag.create({
      data: {
        key: f.key,
        name: f.name,
        description: f.description,
        scope: 'ORG',
        orgId,
        status: f.status,
        rolloutPercent: f.rolloutPercent,
        createdById: owner.id,
        updatedById: owner.id,
      },
    });
    console.log(`  ✅ FeatureFlag ${f.key} (${f.status}) created`);
    created++;
  }

  // 2) Scheduled (future) maintenance window — ANNOUNCEMENT_ONLY so no
  //    existing tests are blocked by the mere existence of this window.
  const winCode = 'm42-seed-quarterly-maintenance';
  const existingWin = await prisma.maintenanceWindow.findFirst({
    where: { orgId, code: winCode },
  });
  if (!existingWin) {
    const now = new Date();
    await prisma.maintenanceWindow.create({
      data: {
        orgId,
        code: winCode,
        title: 'Quarterly Maintenance (Scheduled)',
        message: 'Routine maintenance window. Advisory only — no writes blocked.',
        mode: 'ANNOUNCEMENT_ONLY',
        status: 'SCHEDULED',
        blockCategories: [],
        startsAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        endsAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000),
        createdById: owner.id,
        updatedById: owner.id,
      },
    });
    console.log(`  ✅ MaintenanceWindow ${winCode} (SCHEDULED, ANNOUNCEMENT_ONLY) created`);
    created++;
  } else {
    skipped++;
  }

  // 3) Sample completed training session (history demo)
  const existingSess = await prisma.trainingSession.findFirst({
    where: { orgId, label: 'Owner onboarding walkthrough (seed)' },
  });
  if (!existingSess) {
    const startedAt = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    await prisma.trainingSession.create({
      data: {
        orgId,
        actorUserId: owner.id,
        label: 'Owner onboarding walkthrough (seed)',
        purpose: 'Initial sandbox walkthrough for owner onboarding.',
        mode: 'SIMULATION_ONLY',
        status: 'COMPLETED',
        startedAt,
        expiresAt: new Date(startedAt.getTime() + 60 * 60 * 1000),
        endedAt: new Date(startedAt.getTime() + 30 * 60 * 1000),
        endedById: owner.id,
        metadata: { sourceSeed: 'm42' },
      },
    });
    console.log(`  ✅ TrainingSession (seed COMPLETED) created`);
    created++;
  } else {
    skipped++;
  }

  // 4) One audit row (FLAG_ENABLED for alerts_owner_live_beta)
  const seededFlag = await prisma.featureFlag.findFirst({
    where: { scope: 'ORG', key: 'alerts_owner_live_beta', orgId },
  });
  if (seededFlag) {
    const existingAudit = await prisma.flagAudit.findFirst({
      where: { orgId, flagId: seededFlag.id, action: 'FLAG_ENABLED' },
    });
    if (!existingAudit) {
      await prisma.flagAudit.create({
        data: {
          orgId,
          action: 'FLAG_ENABLED',
          flagId: seededFlag.id,
          actorUserId: owner.id,
          beforeState: { status: 'DISABLED' } as any,
          afterState: { status: 'ENABLED' } as any,
          note: 'Seed: enabling owner live feed beta',
        },
      });
      console.log(`  ✅ FlagAudit FLAG_ENABLED for alerts_owner_live_beta created`);
      created++;
    } else {
      skipped++;
    }
  }

  return { created, skipped };
}

// ── Main Runner ──

async function main(): Promise<void> {
  console.log('\n🌱 Nimbus POS — Seed Runner\n');

  // 1) Seed AppConfig
  console.log('── AppConfig ──');
  const configResult = await seedAppConfig();
  console.log(`   Created: ${configResult.created}, Skipped: ${configResult.skipped}\n`);

  // 2) Seed Roles
  console.log('── Roles ──');
  const rolesResult = await seedRoles();
  console.log(`   Created: ${rolesResult.created}, Skipped: ${rolesResult.skipped}\n`);

  // 3) Seed Permissions
  console.log('── Permissions ──');
  const permsResult = await seedPermissions();
  console.log(`   Created: ${permsResult.created}, Skipped: ${permsResult.skipped}\n`);

  // 4) Seed RolePermissions
  console.log('── RolePermissions ──');
  const rpResult = await seedRolePermissions();
  console.log(`   Created: ${rpResult.created}, Skipped: ${rpResult.skipped}\n`);

  // 4b) Revoke RolePermissions that were intentionally removed from a role's
  //     scope. seedRolePermissions is additive-only, so previously granted but
  //     now-removed perms persist unless explicitly revoked here.
  //     Covers the Waiter MVP tightening and FU-1 (Manager compensation read).
  console.log('── Role scope tightening (revoke stale perms) ──');
  const staleRevoke = await revokeStaleRolePermissions();
  console.log(`   Revoked: ${staleRevoke.revoked}\n`);

  // 4c) T6 rights rulings: for each key listed in rights-rulings.ts the holders become
  //     exactly that list (grant missing, revoke the rest). Wins over ROLE_PERM_MATRIX.
  console.log('── Rights rulings (T6, rights-rulings.ts) ──');
  const rulings = await applyRightsRulings(prisma);
  console.log(
    `   Granted: ${rulings.granted}, Revoked: ${rulings.revoked}` +
      (rulings.missingKeys.length ? `, keys without a row: ${rulings.missingKeys.join(', ')}` : '') +
      (rulings.missingRoles.length ? `, roles not found: ${rulings.missingRoles.join(', ')}` : '') +
      '\n',
  );

  // T15 phase 3: SEED_SCOPE=rights stops here — AppConfig, roles, rights and the rulings, and
  // nothing invented (no demo organisation, people, PINs or menu). This is the only part of the
  // seed a real venue's database gets; the venue itself is loaded the demo-venue loader's way
  // (docs/deploy/RUNBOOK.md).
  if (process.env.SEED_SCOPE === 'rights') {
    console.log('🌱 Rights only (SEED_SCOPE=rights): no demo data written.\n');
    return;
  }

  // 5) Seed Demo Users
  console.log('── Users ──');
  const usersResult = await seedUsers();
  console.log(`   Created: ${usersResult.created}, Skipped: ${usersResult.skipped}\n`);

  // 6) Seed Organization (M3)
  console.log('── Organization (M3) ──');
  const orgResult = await seedOrganization();
  console.log(`   Org ID: ${orgResult.orgId}, Created: ${orgResult.created}\n`);

  // 7) Seed Branches (M3)
  console.log('── Branches (M3) ──');
  const branchesResult = await seedBranches(orgResult.orgId);
  console.log(`   Created: ${branchesResult.created}, Skipped: ${branchesResult.skipped}\n`);

  // 8) Seed Memberships (M3)
  console.log('── Memberships (M3) ──');
  const membershipsResult = await seedMemberships(orgResult.orgId);
  console.log(`   Created: ${membershipsResult.created}, Skipped: ${membershipsResult.skipped}\n`);

  // 9) Seed Quick PINs (M3.1)
  console.log('── Quick PINs (M3.1) ──');
  const quickPinResult = await seedQuickPins(orgResult.orgId);
  console.log(`   Created: ${quickPinResult.created}, Skipped: ${quickPinResult.skipped}\n`);

  // 10) Seed OrgSettings (M4)
  console.log('── OrgSettings (M4) ──');
  const settingsResult = await seedOrgSettings(orgResult.orgId);
  console.log(`   Created: ${settingsResult.created ? 1 : 0}\n`);

  // 11) Seed ExchangeRate (M4)
  console.log('── ExchangeRate (M4) ──');
  const exchangeRateResult = await seedExchangeRate(orgResult.orgId, 'owner@demo.local');
  console.log(`   Created: ${exchangeRateResult.created ? 1 : 0}\n`);

  // 12) Seed Floor Plans (M5)
  console.log('── Floor Plans (M5) ──');
  const floorResult = await seedFloorPlans(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${floorResult.created}, Skipped: ${floorResult.skipped}\n`);

  // 13) Seed Tables (M5)
  console.log('── Tables (M5) ──');
  const tablesResult = await seedTables(orgResult.orgId, 'MAIN', floorResult.floorPlanIds);
  console.log(`   Created: ${tablesResult.created}, Skipped: ${tablesResult.skipped}\n`);
  // T2 phase 2 (E3): every table sits in an area (same rule as the phase 2 migration).
  await assignTableAreas();

  // 14) Seed Categories (M6)
  console.log('── Categories (M6) ──');
  const catResult = await seedCategories(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${catResult.created}, Skipped: ${catResult.skipped}\n`);

  // 15) Seed Tax Categories (M6)
  console.log('── Tax Categories (M6) ──');
  const taxCatResult = await seedTaxCategories(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${taxCatResult.created}, Skipped: ${taxCatResult.skipped}\n`);

  // 16) Seed Menu Items (M6)
  console.log('── Menu Items (M6) ──');
  const menuItemResult = await seedMenuItems(
    orgResult.orgId,
    'MAIN',
    catResult.categoryIds,
    taxCatResult.taxCategoryIds,
  );
  console.log(`   Created: ${menuItemResult.created}, Skipped: ${menuItemResult.skipped}\n`);

  // 17) Seed Browse Groups (M6.1)
  console.log('── Browse Groups (M6.1) ──');
  const bgResult = await seedBrowseGroups(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${bgResult.created}, Skipped: ${bgResult.skipped}\n`);

  // 18) Seed Browse Subgroups (M6.1)
  console.log('── Browse Subgroups (M6.1) ──');
  const bsgResult = await seedBrowseSubgroups(bgResult.groupIds);
  console.log(`   Created: ${bsgResult.created}, Skipped: ${bsgResult.skipped}\n`);

  // 19) Seed Browse Assignments (M6.1)
  console.log('── Browse Assignments (M6.1) ──');
  const assignResult = await seedBrowseAssignments(
    orgResult.orgId,
    'MAIN',
    bgResult.groupIds,
    bsgResult.subgroupIds,
  );
  console.log(`   Updated: ${assignResult.updated}, Skipped: ${assignResult.skipped}\n`);

  // 20) Seed Menu Item Servings (M6.1)
  console.log('── Menu Item Servings (M6.1) ──');
  const servingsResult = await seedMenuItemServings(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${servingsResult.created}, Skipped: ${servingsResult.skipped}\n`);

  // 21) Seed Modifier Groups (M7)
  console.log('── Modifier Groups (M7) ──');
  const modGroupResult = await seedModifierGroups(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${modGroupResult.created}, Skipped: ${modGroupResult.skipped}\n`);

  // 22) Seed Modifier Options (M7)
  console.log('── Modifier Options (M7) ──');
  const modOptionResult = await seedModifierOptions(modGroupResult.groupIds);
  console.log(`   Created: ${modOptionResult.created}, Skipped: ${modOptionResult.skipped}\n`);

  // 23) Seed Item ↔ Modifier Group Assignments (M7)
  console.log('── Item Modifier Assignments (M7) ──');
  const modAssignResult = await seedItemModifierAssignments(
    orgResult.orgId,
    'MAIN',
    modGroupResult.groupIds,
  );
  console.log(`   Created: ${modAssignResult.created}, Skipped: ${modAssignResult.skipped}\n`);

  // 24) Seed Inventory Items (M8)
  console.log('── Inventory Items (M8) ──');
  const invItemResult = await seedInventoryItems(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${invItemResult.created}, Skipped: ${invItemResult.skipped}\n`);

  // 25) Seed Recipes (M8)
  console.log('── Recipes (M8) ──');
  const recipeResult = await seedRecipes(orgResult.orgId, 'MAIN', invItemResult.itemIds);
  console.log(`   Created: ${recipeResult.created}, Skipped: ${recipeResult.skipped}\n`);

  // 26) Seed Stock Batches (M9)
  console.log('── Stock Batches (M9) ──');
  const stockBatchResult = await seedStockBatches(orgResult.orgId, 'MAIN', invItemResult.itemIds);
  console.log(`   Created: ${stockBatchResult.created}, Skipped: ${stockBatchResult.skipped}\n`);

  // 27) Seed Orders (M10)
  console.log('── Orders (M10) ──');
  const ordersResult = await seedOrders(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${ordersResult.created}, Skipped: ${ordersResult.skipped}\n`);

  // 28) Seed KDS Data (M11)
  console.log('── KDS Data (M11) ──');
  const kdsResult = await seedKdsData(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${kdsResult.created}, Skipped: ${kdsResult.skipped}\n`);

  // 29) Seed Discounts (M12)
  console.log('── Discounts (M12) ──');
  const discountsResult = await seedDiscounts(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${discountsResult.created}, Skipped: ${discountsResult.skipped}\n`);

  // 30) Seed Payments (M13)
  console.log('── Payments (M13) ──');
  const paymentsResult = await seedPayments(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${paymentsResult.created}, Skipped: ${paymentsResult.skipped}\n`);

  // 31) Seed Shifts + Tills (M15)
  console.log('── Shifts + Tills (M15) ──');
  const shiftsResult = await seedShiftsAndTills(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${shiftsResult.created}, Skipped: ${shiftsResult.skipped}\n`);

  // 32) Seed Reservations + Deposits (M16)
  console.log('── Reservations + Deposits (M16) ──');
  const reservationsResult = await seedReservations(orgResult.orgId, 'MAIN');
  console.log(
    `   Created: ${reservationsResult.created}, Skipped: ${reservationsResult.skipped}\n`,
  );

  // 33) Seed Events + Booking Portal + Ticketing (M17)
  console.log('── Events + Booking Portal + Ticketing (M17) ──');
  const eventsResult = await seedEvents(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${eventsResult.created}, Skipped: ${eventsResult.skipped}\n`);

  // 34) Seed Anomaly Detection + Anti-Theft Signals (M18)
  console.log('── Anomaly Detection + Anti-Theft Signals (M18) ──');
  const analyticsResult = await seedAnalyticsData(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${analyticsResult.created}, Skipped: ${analyticsResult.skipped}\n`);

  // 35) Seed Operational Dashboards + KPI Streams (M19)
  console.log('── Operational Dashboards + KPI Streams (M19) ──');
  const dashboardResult = await seedDashboardData(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${dashboardResult.created}, Skipped: ${dashboardResult.skipped}\n`);

  // 36) Seed Reporting v1 + Exports (M20)
  console.log('── Reporting v1 + Exports (M20) ──');
  const reportsResult = await seedReportsData(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${reportsResult.created}, Skipped: ${reportsResult.skipped}\n`);

  // 37) Seed Documents + Uploads + Attachments (M22)
  console.log('── Documents + Uploads + Attachments (M22) ──');
  const documentsResult = await seedDocumentsData(orgResult.orgId, 'main');
  console.log(`   Created: ${documentsResult.created}, Skipped: ${documentsResult.skipped}\n`);

  // 38) Seed Employees + Contracts + HR Core (M23)
  console.log('── Employees + Contracts + HR Core (M23) ──');
  const hrResult = await seedHrData(orgResult.orgId, 'main');
  console.log(`   Created: ${hrResult.created}, Skipped: ${hrResult.skipped}\n`);

  // 39) Seed Attendance + Leave + Shift Swaps (M24)
  console.log('── Attendance + Leave + Shift Swaps (M24) ──');
  const attendanceResult = await seedAttendanceData(orgResult.orgId, 'main');
  console.log(`   Created: ${attendanceResult.created}, Skipped: ${attendanceResult.skipped}\n`);

  // 40) Seed Workforce / Scheduling (M25)
  console.log('── Scheduling + Templates + Duty Roster (M25) ──');
  const workforceResult = await seedWorkforceData(orgResult.orgId, 'main');
  console.log(`   Created: ${workforceResult.created}, Skipped: ${workforceResult.skipped}\n`);

  // 41) Seed Payroll (M26)
  console.log('── Payroll Engine + Pay Runs + Payslips (M26) ──');
  const payrollResult = await seedPayrollData(orgResult.orgId, 'main');
  console.log(`   Created: ${payrollResult.created}, Skipped: ${payrollResult.skipped}\n`);

  // 42) Seed Staff Insights + Awards + Promotions (M27)
  console.log('── Staff Insights + Awards + Promotion Suggestions (M27) ──');
  const staffInsightsResult = await seedStaffInsightsData(orgResult.orgId, 'main');
  console.log(
    `   Created: ${staffInsightsResult.created}, Skipped: ${staffInsightsResult.skipped}\n`,
  );

  // 43) Seed Accounting Foundation (M28)
  console.log('── Accounting Foundation — COA + Cost Centers + Fiscal Periods (M28) ──');
  const accountingResult = await seedAccountingFoundationData(orgResult.orgId, 'main');
  console.log(
    `   Created: ${accountingResult.created}, Skipped: ${accountingResult.skipped}\n`,
  );

  // 44) Seed General Ledger + Journal Entries + Posting Engine (M29)
  console.log('── General Ledger + Journal Entries + Posting Engine (M29) ──');
  const ledgerResult = await seedLedgerData(orgResult.orgId, 'main');
  console.log(
    `   Created: ${ledgerResult.created}, Skipped: ${ledgerResult.skipped}\n`,
  );

  // 45) Seed Alerts + Digests + Owner Live Views (M40)
  console.log('── Alerts + Digests + Owner Live Views (M40) ──');
  const alertsResult = await seedAlertsData(orgResult.orgId, 'MAIN');
  console.log(`   Created: ${alertsResult.created}, Skipped: ${alertsResult.skipped}\n`);

  // 46) Seed Reliability Layer (M41)
  console.log('── Reliability: Idempotency + Sync Jobs + Conflicts (M41) ──');
  const reliabilityResult = await seedReliabilityData();
  console.log(`   Created: ${reliabilityResult.created}, Skipped: ${reliabilityResult.skipped}\n`);

  // 47) Seed Control Plane (M42)
  console.log('── Control Plane: Feature Flags + Maintenance Windows + Training Mode (M42) ──');
  const controlPlaneResult = await seedControlPlaneData();
  console.log(`   Created: ${controlPlaneResult.created}, Skipped: ${controlPlaneResult.skipped}\n`);

  // Record seed execution
  await recordSeedRun(
    'm1-baseline',
    `AppConfig: ${configResult.created} created, ${configResult.skipped} skipped`,
  );
  await recordSeedRun(
    'm2-auth-rbac',
    `Roles: ${rolesResult.created}c/${rolesResult.skipped}s | Perms: ${permsResult.created}c/${permsResult.skipped}s | RolePerms: ${rpResult.created}c/${rpResult.skipped}s | Users: ${usersResult.created}c/${usersResult.skipped}s`,
  );
  await recordSeedRun(
    'm3-tenancy',
    `Org: ${orgResult.created ? 1 : 0}c | Branches: ${branchesResult.created}c/${branchesResult.skipped}s | Memberships: ${membershipsResult.created}c/${membershipsResult.skipped}s`,
  );
  await recordSeedRun(
    'm3.1-quick-pin',
    `QuickPINs: ${quickPinResult.created}c/${quickPinResult.skipped}s`,
  );
  await recordSeedRun(
    'm4-org-settings',
    `OrgSettings: ${settingsResult.created ? 1 : 0}c | ExchangeRate: ${exchangeRateResult.created ? 1 : 0}c`,
  );
  await recordSeedRun(
    'm5-floor-plans-tables',
    `FloorPlans: ${floorResult.created}c/${floorResult.skipped}s | Tables: ${tablesResult.created}c/${tablesResult.skipped}s`,
  );
  await recordSeedRun(
    'm6-menu-catalog',
    `Categories: ${catResult.created}c/${catResult.skipped}s | TaxCategories: ${taxCatResult.created}c/${taxCatResult.skipped}s | MenuItems: ${menuItemResult.created}c/${menuItemResult.skipped}s`,
  );
  await recordSeedRun(
    'm6.1-menu-taxonomy-servings',
    `BrowseGroups: ${bgResult.created}c/${bgResult.skipped}s | Subgroups: ${bsgResult.created}c/${bsgResult.skipped}s | Assignments: ${assignResult.updated}u/${assignResult.skipped}s | Servings: ${servingsResult.created}c/${servingsResult.skipped}s`,
  );
  await recordSeedRun(
    'm7-modifier-groups-options',
    `ModifierGroups: ${modGroupResult.created}c/${modGroupResult.skipped}s | ModifierOptions: ${modOptionResult.created}c/${modOptionResult.skipped}s | Assignments: ${modAssignResult.created}c/${modAssignResult.skipped}s`,
  );
  await recordSeedRun(
    'm8-recipes-costing',
    `InventoryItems: ${invItemResult.created}c/${invItemResult.skipped}s | Recipes: ${recipeResult.created}c/${recipeResult.skipped}s`,
  );
  await recordSeedRun(
    'm9-inventory-stock',
    `StockBatches: ${stockBatchResult.created}c/${stockBatchResult.skipped}s`,
  );
  await recordSeedRun(
    'm10-pos-orders',
    `Orders: ${ordersResult.created}c/${ordersResult.skipped}s`,
  );
  await recordSeedRun(
    'm11-kds-station-routing',
    `KDS: ${kdsResult.created}c/${kdsResult.skipped}s`,
  );
  await recordSeedRun(
    'm12-discounts-approval',
    `Discounts: ${discountsResult.created}c/${discountsResult.skipped}s`,
  );
  await recordSeedRun(
    'm13-payments',
    `Payments: ${paymentsResult.created}c/${paymentsResult.skipped}s`,
  );
  await recordSeedRun(
    'm15-shifts-tills',
    `Shifts+Tills: ${shiftsResult.created}c/${shiftsResult.skipped}s`,
  );
  await recordSeedRun(
    'm16-reservations-deposits',
    `Reservations: ${reservationsResult.created}c/${reservationsResult.skipped}s`,
  );
  await recordSeedRun(
    'm17-events-booking-ticketing',
    `Events: ${eventsResult.created}c/${eventsResult.skipped}s`,
  );
  await recordSeedRun(
    'm18-anomaly-anti-theft',
    `Analytics: ${analyticsResult.created}c/${analyticsResult.skipped}s`,
  );
  await recordSeedRun(
    'm19-dashboards-kpi-streams',
    `Dashboards: ${dashboardResult.created}c/${dashboardResult.skipped}s`,
  );
  await recordSeedRun(
    'm20-reporting-exports',
    `Reports: ${reportsResult.created}c/${reportsResult.skipped}s`,
  );
  await recordSeedRun(
    'm22-documents-uploads',
    `Documents: ${documentsResult.created}c/${documentsResult.skipped}s`,
  );
  await recordSeedRun(
    'm23-employees-contracts-hr',
    `HR: ${hrResult.created}c/${hrResult.skipped}s`,
  );
  await recordSeedRun(
    'm24-attendance-leave-shift-swaps',
    `Attendance: ${attendanceResult.created}c/${attendanceResult.skipped}s`,
  );
  await recordSeedRun(
    'm25-scheduling-templates-duty-roster',
    `Workforce: ${workforceResult.created}c/${workforceResult.skipped}s`,
  );
  await recordSeedRun(
    'm26-payroll-engine-pay-runs-payslips',
    `Payroll: ${payrollResult.created}c/${payrollResult.skipped}s`,
  );
  await recordSeedRun(
    'm29-general-ledger-journals-posting',
    `Ledger: ${ledgerResult.created}c/${ledgerResult.skipped}s`,
  );
  await recordSeedRun(
    'm40-alerts-digests-owner-live',
    `Alerts/Channels/Digests/Deliveries/LiveEvents: ${alertsResult.created}c/${alertsResult.skipped}s`,
  );
  await recordSeedRun(
    'm41-reliability-layer',
    `Idempotency+SyncJobs+Conflicts: ${reliabilityResult.created}c/${reliabilityResult.skipped}s`,
  );
  await recordSeedRun(
    'm42-control-plane',
    `FeatureFlags+MaintenanceWindows+TrainingSessions+FlagAudits: ${controlPlaneResult.created}c/${controlPlaneResult.skipped}s`,
  );
  await recordSeedRun(
    'bg1-invitation-password-frontline',
    'BG1: Invitation lifecycle + Password reset + Frontline staff onboarding (perms+role bindings)',
  );
  await recordSeedRun(
    'bg1.1-frontline-quick-pin-admin',
    'BG1.1: Frontline PIN-first refinement + manager Quick PIN admin (auth:quick-pin:read|write granted to Owner+Manager)',
  );
  await recordSeedRun(
    'bg2-unified-approvals-and-audit-timeline',
    'BG2: Unified Approvals Inbox + Global Audit Timeline (approvals:read|decide + audit:read granted to Owner+Manager)',
  );
  await recordSeedRun(
    'bg3-reliability-rollout',
    'BG3: Reliability rollout — Idempotency-Key support added across payments/refunds/AR/AP/payroll/shifts/tills/public-bookings/inventory/sync.replay; maintenance-window blocking applied to BILLING/ACCOUNTING/INVENTORY/PUBLIC_BOOKING categories; training-mode short-circuit applied to payments.intents/refunds.create/inventory.adjustments/public.reservations.confirm. No new permissions or schema.',
  );
  await recordSeedRun(
    'bg4a-receipts-surface',
    'BG4.A: Receipts surface — pos:receipt:read|reprint|send granted to Owner+Manager+Cashier+Waiter. No schema change. Receipt id == orderId; reprint/send wrapped by BG3 facade (idempotency-optional). Send currently records PENDING delivery (no live email/SMS/WhatsApp adapter); RECEIPT_VIEWED/REPRINTED/SENT audit actions feed BG2 audit timeline.',
  );
  await recordSeedRun(
    'bg4b-pos-order-handoff',
    'BG4.B: POS Order Handoff — split-bill / split-items / merge / transfer-table / transfer-server / move-items endpoints under /api/pos/orders/*. Adds Order.splitFromOrderId + Order.mergedIntoOrderId self-references (additive nullable FKs). Permissions: pos:order:split (Owner+Manager+Cashier), pos:order:merge (Owner+Manager+Cashier), pos:order:transfer (Owner+Manager+Cashier+Waiter), pos:order:move-items (Owner+Manager+Cashier+Waiter); Chef denied across all four. All six endpoints wrapped by BG3 facade (category:null, idempotencyMode:optional). KDS strategy: existing tickets preserved + metadata-marked (bg4bSupersededBy / bg4bMergedInto / bg4bItemsMovedTo); destination orders not auto-republished.',
  );
  await recordSeedRun(
    'bg5-device-printer-terminal-registry',
    'BG5: Device / Printer / Terminal Registry — Device + PrinterRoute models (additive). Endpoints under /api/devices/*: activate, list, detail, history, status, kds/register, printers/routes (upsert/list), terminals/pair, terminals/:id/unpair. Permissions: devices:read (Owner+Manager+Cashier+Waiter), devices:write|status:write|routes:write|terminals:write (Owner+Manager); Chef denied across all five. Mutating endpoints wrapped by BG3 facade (category:null, idempotencyMode:optional). Terminal pairing is STUB only (no live card-terminal traffic); printer routing is configuration metadata (no driver invocation).',
  );
  await recordSeedRun(
    'bg6-exports-and-downloads',
    'BG6: Unified export/download facade + AP supplier detail. Adds GET /api/accounting/ap/suppliers/:id (closes BG0 missing route, permission accounting:ap:bill:read). New /api/exports surface (POST/GET/GET-detail/GET-download) normalises report exports + document downloads behind a single envelope; exportId encoded as <domain>:<id>. Permissions: exports:read|write|download granted to Owner+Manager+Accountant; Chef denied. POST /api/exports wrapped by BG3 facade (category:null, idempotencyMode:optional). No new schema, no new migration; delegates to ReportsService.createExport / DocumentsService.downloadDocument. Public diner payments still PENDING; PesaPal still owner-SaaS only.',
  );
  await recordSeedRun(
    'bg7-hms-integration',
    'BG7: HMS Integration façade (read-only). Adds ApiKey.branchId (nullable; null=org-wide, set=single-branch) + ApiKey.lastUsedIp; new IntegrationAccessLog table (append-only journal). New ApiKeyAuthGuard authenticates inbound requests via x-api-key header (SHA-256 hash lookup) and synthesizes a request principal with permissions=[hms:read:*]. New module hms-integration exposes read-only /api/hms/* endpoints: whoami, access-logs, organization, branches, orders (list+detail), payments, refunds, sales/summary, reservations, events, event-bookings, menu, inventory, shifts, accounting/{accounts,invoices,vendor-bills}. Branch-scoped keys force branchId filter on all results regardless of caller-supplied query params. Every request journaled to integration_access_logs by HmsAccessLogInterceptor. CreateApiKeyDto extended to accept optional branchId (validated to belong to org). New permission hms:read:* listed in catalog but NOT granted to any human role — granted automatically by the API key itself. NO writes; NO mutation surface. Compatible with org-wide HMS (one key sees all restaurants in the org) or single-restaurant HMS (one key per branch).',
  );
  console.log('── SeedHistory markers recorded ──\n');

  console.log('🌱 Seed complete.\n');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
