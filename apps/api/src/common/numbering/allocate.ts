import { Prisma } from '@prisma/client';

type Db = {
  $executeRaw: Prisma.TransactionClient['$executeRaw'];
  $queryRaw: Prisma.TransactionClient['$queryRaw'];
};

/**
 * T13 phase 2 — every numbered thing takes its number from one allocator.
 *
 * The number is the next value of a counter row per (scope, kind) in `number_counters`, moved
 * by one UPDATE that also takes the highest number already in the table: so two callers at the
 * same instant get two numbers (the row lock orders them), a number written some other way
 * (an import, an old writer) is never handed out again, and the call works inside or outside a
 * transaction. Inside one, the counter row stays locked until it commits, as the order
 * allocator's branch lock does. A failed insert leaves a gap, never a duplicate.
 *
 * Tables, columns and prefixes are constants (never caller text); the scope column says
 * whether a number runs per branch or per organisation, as each table's unique index does.
 */
export const NUMBERED = {
  journal: {
    table: 'journal_entries',
    column: 'journal_number',
    scope: 'org_id',
    prefix: 'JNL',
    width: 6,
  },
  invoice: {
    table: 'invoices',
    column: 'invoice_number',
    scope: 'org_id',
    prefix: 'INV',
    width: 6,
  },
  arReceipt: {
    table: 'ar_receipts',
    column: 'receipt_number',
    scope: 'org_id',
    prefix: 'RCP',
    width: 6,
  },
  arCreditNote: {
    table: 'ar_credit_notes',
    column: 'credit_note_number',
    scope: 'org_id',
    prefix: 'AR-CN',
    width: 6,
  },
  apBill: {
    table: 'vendor_bills',
    column: 'bill_number',
    scope: 'org_id',
    prefix: 'BILL',
    width: 6,
  },
  apPayment: {
    table: 'vendor_payments',
    column: 'payment_number',
    scope: 'org_id',
    prefix: 'AP-PAY',
    width: 6,
  },
  apCreditNote: {
    table: 'credit_notes',
    column: 'credit_note_number',
    scope: 'org_id',
    prefix: 'CN',
    width: 6,
  },
  shift: { table: 'shifts', column: 'shift_number', scope: 'branch_id', prefix: 'SHF', width: 6 },
  employee: {
    table: 'employees',
    column: 'employee_code',
    scope: 'org_id',
    prefix: 'EMP',
    width: 5,
  },
  contract: {
    table: 'employment_contracts',
    column: 'contract_number',
    scope: 'org_id',
    prefix: 'CTR',
    width: 5,
  },
  transfer: {
    table: 'inter_branch_transfers',
    column: 'transfer_number',
    scope: 'org_id',
    prefix: 'TRF',
    width: 6,
  },
  reservation: {
    table: 'reservations',
    column: 'reservation_number',
    scope: 'branch_id',
    prefix: 'RES',
    width: 6,
  },
  event: { table: 'events', column: 'event_number', scope: 'branch_id', prefix: 'EVT', width: 6 },
  booking: {
    table: 'event_bookings',
    column: 'booking_number',
    scope: 'branch_id',
    prefix: 'BKG',
    width: 6,
  },
  ticket: {
    table: 'event_tickets',
    column: 'ticket_number',
    scope: 'branch_id',
    prefix: 'TKT',
    width: 6,
  },
  approvalRequest: {
    table: 'approval_requests',
    column: 'number',
    scope: 'branch_id',
    prefix: 'REQ',
    width: 6,
  },
  storeRequest: {
    table: 'store_requests',
    column: 'number',
    scope: 'branch_id',
    prefix: 'SR',
    width: 6,
  },
  purchaseOrder: {
    table: 'purchase_orders',
    column: 'number',
    scope: 'branch_id',
    prefix: 'PO',
    width: 6,
  },
  delivery: { table: 'deliveries', column: 'number', scope: 'branch_id', prefix: 'DEL', width: 6 },
  stockCount: {
    table: 'stock_counts',
    column: 'number',
    scope: 'branch_id',
    prefix: 'CNT',
    width: 6,
  },
  bill: {
    table: 'bill_prints',
    column: 'bill_number',
    scope: 'branch_id',
    prefix: 'BIL',
    width: 6,
  },
} as const;

export type NumberedKind = keyof typeof NUMBERED;

/** The next number of `kind` in `scopeId` (a branch or an organisation id, as the kind says). */
export async function allocateNumber(
  db: Db,
  kind: NumberedKind,
  scopeId: string,
  prefixOverride?: string,
): Promise<string> {
  const t = NUMBERED[kind];
  const prefix = prefixOverride ?? t.prefix;
  const key = `${kind}:${prefix}`;
  const pattern = `^${prefix}-([0-9]+)$`;
  await db.$executeRaw`
    INSERT INTO "number_counters" ("scope_key", "kind", "last", "updated_at")
    VALUES (${scopeId}, ${key}, 0, (now() AT TIME ZONE 'UTC'))
    ON CONFLICT ("scope_key", "kind") DO NOTHING`;
  const rows = await db.$queryRaw<{ last: string }[]>`
    UPDATE "number_counters"
       SET "last" = GREATEST(
             "last",
             (SELECT COALESCE(MAX(CAST(SUBSTRING(${Prisma.raw(`"${t.column}"`)} FROM ${pattern}) AS NUMERIC)), 0)
                FROM ${Prisma.raw(`"${t.table}"`)}
               WHERE ${Prisma.raw(`"${t.scope}"`)} = ${scopeId})
           ) + 1,
           "updated_at" = (now() AT TIME ZONE 'UTC')
     WHERE "scope_key" = ${scopeId} AND "kind" = ${key}
     RETURNING "last"::text AS "last"`;
  const n = BigInt(rows[0].last);
  return `${prefix}-${n.toString().padStart(t.width, '0')}`;
}
