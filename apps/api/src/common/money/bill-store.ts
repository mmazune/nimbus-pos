import { createHash } from 'crypto';
import { Prisma, TaxTreatment as DbTaxTreatment, LineFate } from '@prisma/client';
import { businessDayOf } from '../../modules/approval-requests/business-day';
import { BillLineFate, BillOut, TaxTreatment, workOutBill } from './bill';
import { marginOf } from './line-cost';

const Decimal = Prisma.Decimal;
type Decimal = Prisma.Decimal;
type Db = Prisma.TransactionClient;

/**
 * T16A parts 1, 2, 3 and 5: the bill as it is stored. `recalcBill` reads a bill's final state
 * (its lines, the discount it holds with what it was asked on, the service charge, each line's tax
 * group and the company's VAT registration on the bill's trading day), works it out with the one
 * function `workOutBill`, and writes every line's shares and tax and the bill's totals back.
 * Every place that changes a bill calls this; none adds or takes away on its own.
 */

/** Ids made from the organisation, so two writers making the company at once make one. */
export const companyIdOf = (orgId: string) =>
  'le' + createHash('md5').update(orgId).digest('hex').slice(0, 23);
const codeIdOf = (orgId: string, code: string) =>
  'tc' + createHash('md5').update(orgId + code).digest('hex').slice(0, 23);
const rateIdOf = (codeId: string) =>
  'rt' + createHash('md5').update(codeId).digest('hex').slice(0, 23);
const regIdOf = (orgId: string) =>
  'tr' + createHash('md5').update(orgId + 'VAT').digest('hex').slice(0, 23);

export const SALE_CODES = {
  STANDARD: 'OUT-STD',
  ZERO: 'OUT-ZERO',
  EXEMPT: 'OUT-EXEMPT',
} as const;

/** The venue's cut-off hour (OrgSettings.businessDayEndsHour, 5 when unset). */
export async function endsHourOf(db: Db, orgId: string): Promise<number> {
  const s = await db.orgSettings.findUnique({
    where: { orgId },
    select: { businessDayEndsHour: true },
  });
  return s?.businessDayEndsHour ?? 5;
}

/** The trading day of a moment for this organisation: Kampala time and the venue's cut-off. */
export async function tradingDayOf(db: Db, orgId: string, at = new Date()): Promise<string> {
  return businessDayOf(at, await endsHourOf(db, orgId));
}

/**
 * The company behind a branch (part 5). Every organisation that existed got one in the T16A
 * migration; one made since (the seed, a new business, a test) gets it here, by the same rule:
 * from what it has (its legal name or name, its TIN, its currency), registered for VAT from its
 * first trading day when its settings carry a VAT percent, with the three sale groups.
 */
export async function ensureCompany(db: Db, orgId: string, branchId: string): Promise<string> {
  const b = await db.branch.findUnique({
    where: { id: branchId },
    select: { legalEntityId: true },
  });
  if (b?.legalEntityId) return b.legalEntityId;
  const id = companyIdOf(orgId);
  const org = await db.organization.findUniqueOrThrow({ where: { id: orgId } });
  const settings = await db.orgSettings.findUnique({ where: { orgId } });
  const firstDay = new Date(
    `${businessDayOf(org.createdAt, settings?.businessDayEndsHour ?? 5)}T00:00:00Z`,
  );
  const vat = settings ? new Decimal(settings.vatPercent) : new Decimal(18);
  await db.$executeRaw`
    INSERT INTO "legal_entities" ("id", "org_id", "legal_name", "trading_name", "tin", "home_currency", "updated_at")
    VALUES (${id}, ${orgId}, ${org.legalName ?? org.name}, ${org.name}, ${org.taxId},
            ${settings?.currency ?? 'UGX'}, CURRENT_TIMESTAMP)
    ON CONFLICT ("id") DO NOTHING`;
  const codes: [string, string, DbTaxTreatment, Decimal][] = [
    [SALE_CODES.STANDARD, 'VAT standard', 'STANDARD', vat],
    [SALE_CODES.ZERO, 'VAT zero-rated', 'ZERO', new Decimal(0)],
    [SALE_CODES.EXEMPT, 'VAT exempt', 'EXEMPT', new Decimal(0)],
  ];
  for (const [code, name, treatment, pct] of codes) {
    const cid = codeIdOf(orgId, code);
    await db.$executeRaw`
      INSERT INTO "tax_codes" ("id", "org_id", "legal_entity_id", "code", "name", "use", "treatment", "active_from")
      VALUES (${cid}, ${orgId}, ${id}, ${code}, ${name}, 'SALE', ${treatment}::"TaxTreatment", ${firstDay})
      ON CONFLICT ("id") DO NOTHING`;
    await db.$executeRaw`
      INSERT INTO "tax_rates" ("id", "tax_code_id", "percent", "starts_on", "source", "maker_id")
      VALUES (${rateIdOf(cid)}, ${cid}, ${pct}, ${firstDay}, 'org_settings.vat_percent', 'system:t16a')
      ON CONFLICT ("id") DO NOTHING`;
  }
  if (vat.gt(0)) {
    await db.$executeRaw`
      INSERT INTO "tax_registrations" ("id", "org_id", "legal_entity_id", "kind", "number", "starts_on", "maker_id")
      VALUES (${regIdOf(orgId)}, ${orgId}, ${id}, 'VAT', ${org.taxId}, ${firstDay}, 'system:t16a')
      ON CONFLICT DO NOTHING`;
  }
  await db.branch.updateMany({
    where: { organizationId: orgId, legalEntityId: null },
    data: { legalEntityId: id },
  });
  return id;
}

/** Registered for VAT on that day? */
export async function vatRegisteredOn(db: Db, legalEntityId: string, day: string) {
  const d = new Date(`${day}T00:00:00Z`);
  const reg = await db.taxRegistration.findFirst({
    where: {
      legalEntityId,
      kind: 'VAT',
      startsOn: { lte: d },
      OR: [{ endsOn: null }, { endsOn: { gte: d } }],
    },
    select: { id: true },
  });
  return !!reg;
}

/**
 * Part 4: a dish's VAT rate on a day, the same way a bill finds it (its tax group, else the
 * company's standard group; 0 when the company is not registered, or the group is zero or
 * exempt). Margins are worked out on the price without it.
 */
export async function saleRateOf(
  db: Db,
  orgId: string,
  branchId: string,
  menuItemId: string,
  day?: string,
): Promise<Decimal> {
  const d = day ?? (await tradingDayOf(db, orgId));
  const companyId = await ensureCompany(db, orgId, branchId);
  if (!(await vatRegisteredOn(db, companyId, d))) return new Decimal(0);
  const item = await db.menuItem.findUnique({
    where: { id: menuItemId },
    select: { taxCategory: { select: { taxCode: { select: { id: true, treatment: true, legalEntityId: true } } } } },
  });
  const tc = item?.taxCategory?.taxCode;
  const code =
    tc && tc.legalEntityId === companyId
      ? tc
      : await db.taxCode.findUniqueOrThrow({
          where: { legalEntityId_code: { legalEntityId: companyId, code: SALE_CODES.STANDARD } },
          select: { id: true, treatment: true },
        });
  if (code.treatment === 'ZERO' || code.treatment === 'EXEMPT') return new Decimal(0);
  return (await rateOn(db, code.id, d)) ?? new Decimal(0);
}

/** A price with VAT inside it, without it: price x 100 / (100 + rate), to the cent. */
export function priceWithoutVat(price: Decimal | Prisma.Decimal | string, ratePct: Decimal | Prisma.Decimal) {
  const r = new Decimal(ratePct);
  const p = new Decimal(price);
  return r.lte(0) ? p : p.mul(100).div(r.add(100)).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

/** The rate of a tax code on a day: the row whose first day is the latest on or before it. */
async function rateOn(db: Db, taxCodeId: string, day: string): Promise<Decimal | null> {
  const d = new Date(`${day}T00:00:00Z`);
  const r = await db.taxRate.findFirst({
    where: { taxCodeId, startsOn: { lte: d }, OR: [{ endsOn: null }, { endsOn: { gte: d } }] },
    orderBy: { startsOn: 'desc' },
    select: { percent: true },
  });
  return r ? new Decimal(r.percent) : null;
}

const FATE_OF_GIFT: Record<string, BillLineFate> = {
  ON_THE_HOUSE: 'ON_THE_HOUSE',
  STAFF_MEAL: 'STAFF_FOOD',
};

/** A line's fate: stored, or (for a line given before T16A) read from what was given. */
function fateOfLine(l: { fate: LineFate; metadata: Prisma.JsonValue }): BillLineFate {
  if (l.fate === 'ON_THE_HOUSE' || l.fate === 'STAFF_FOOD') return l.fate;
  const given = (l.metadata as { given?: { kind?: string } } | null)?.given;
  return (given?.kind && FATE_OF_GIFT[given.kind]) || 'SOLD';
}

function menuValueOf(l: { metadata: Prisma.JsonValue }): Decimal | null {
  const v = (l.metadata as { given?: { value?: string } } | null)?.given?.value;
  return v !== undefined && v !== null ? new Decimal(v) : null;
}

export interface RecalcOptions {
  /** A quick sale at the counter carries no service charge. */
  noServiceCharge?: boolean;
  /** Freeze the tax and rate on every line (the bill is being paid). */
  freeze?: boolean;
}

/**
 * Works out the bill from what is stored and writes it back. Returns what the function said, or
 * null for a bill closed before tax was kept (it stays exactly as it was).
 */
export async function recalcBill(
  db: Db,
  orderId: string,
  opts: RecalcOptions = {},
): Promise<BillOut | null> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orgId: true,
      branchId: true,
      tradingDay: true,
      createdAt: true,
      taxState: true,
      status: true,
      metadata: true,
      splitFromOrderId: true,
    },
  });
  if (!order) return null;
  if (order.taxState === 'BEFORE_TAX_KEPT' && order.status === 'CLOSED') return null;

  // The bill's trading day: its own; a bill split or moved off another keeps that one's day.
  let day = order.tradingDay;
  if (!day && order.splitFromOrderId) {
    const parent = await db.order.findUnique({
      where: { id: order.splitFromOrderId },
      select: { tradingDay: true },
    });
    day = parent?.tradingDay ?? null;
  }
  day = day ?? (await tradingDayOf(db, order.orgId, order.createdAt));
  const companyId = await ensureCompany(db, order.orgId, order.branchId);
  const registered = await vatRegisteredOn(db, companyId, day);

  const items = await db.orderItem.findMany({
    where: { orderId },
    select: {
      id: true,
      createdAt: true,
      subtotal: true,
      fate: true,
      metadata: true,
      voidedAt: true,
      taxFrozenAt: true,
      taxRatePct: true,
      taxTreatment: true,
      taxCodeId: true,
      costTotal: true,
      costState: true,
      menuItem: {
        select: {
          taxCategory: {
            select: { taxCode: { select: { id: true, treatment: true, legalEntityId: true } } },
          },
        },
      },
    },
  });

  // Each line's tax group: its dish's group, or the company's standard group (a new dish is
  // 18 % until somebody says otherwise). The rate is the one of the bill's trading day.
  const stdCode = await db.taxCode.findUniqueOrThrow({
    where: { legalEntityId_code: { legalEntityId: companyId, code: SALE_CODES.STANDARD } },
    select: { id: true, treatment: true },
  });
  const rateCache = new Map<string, Decimal | null>();
  const rateFor = async (codeId: string) => {
    if (!rateCache.has(codeId)) rateCache.set(codeId, await rateOn(db, codeId, day));
    return rateCache.get(codeId)!;
  };
  let rateMissing = false;
  const lines = [];
  const codeOf = new Map<string, { id: string; treatment: DbTaxTreatment }>();
  for (const it of items) {
    // A line frozen at pay keeps its rate and group (a bill opened again, S-10).
    if (it.taxFrozenAt && it.taxRatePct !== null && it.taxTreatment && it.taxCodeId) {
      codeOf.set(it.id, { id: it.taxCodeId, treatment: it.taxTreatment });
      lines.push({
        id: it.id,
        sortKey: `${it.createdAt.toISOString()}#${it.id}`,
        gross: new Decimal(it.subtotal),
        menuValue: menuValueOf(it),
        fate: fateOfLine(it),
        ratePct: new Decimal(it.taxRatePct),
        treatment: (it.taxTreatment === 'ZERO' || it.taxTreatment === 'EXEMPT'
          ? it.taxTreatment
          : 'STANDARD') as TaxTreatment,
        voided: it.voidedAt !== null,
      });
      continue;
    }
    const tc = it.menuItem.taxCategory?.taxCode;
    const code = tc && tc.legalEntityId === companyId ? tc : stdCode;
    codeOf.set(it.id, code);
    const rate = await rateFor(code.id);
    if (rate === null) rateMissing = true;
    const treatment: TaxTreatment =
      code.treatment === 'ZERO' || code.treatment === 'EXEMPT' ? code.treatment : 'STANDARD';
    lines.push({
      id: it.id,
      sortKey: `${it.createdAt.toISOString()}#${it.id}`,
      gross: new Decimal(it.subtotal),
      menuValue: menuValueOf(it),
      fate: fateOfLine(it),
      ratePct: rate ?? new Decimal(0),
      treatment,
      voided: it.voidedAt !== null,
    });
  }

  // The discount the bill holds: the newest one asked that was approved. It counts only the
  // lines it was asked on, at the value each had then (S-33). One asked before T16A has no
  // stored lines and counts every live line at its value now, as it always did.
  const d = await db.discount.findFirst({
    where: { orderId, status: 'APPROVED' },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: { lines: true },
  });
  const discount = d
    ? {
        type: d.type,
        value: new Decimal(d.value),
        lines:
          d.baseAmount === null
            ? lines.filter((l) => !l.voided).map((l) => ({ id: l.id, value: l.gross }))
            : d.lines.map((x) => ({ id: x.orderItemId, value: new Decimal(x.value) })),
      }
    : null;

  const settings = await db.orgSettings.findUnique({
    where: { orgId: order.orgId },
    select: { serviceChargePct: true, currency: true },
  });
  const quickSale = (order.metadata as { source?: string } | null)?.source === 'QUICK_SALE';
  const out = workOutBill({
    // Whole shillings for UGX (it has no smaller coin); cents for any other currency.
    places: (settings?.currency ?? 'UGX') === 'UGX' ? 0 : 2,
    lines,
    discount,
    serviceChargePct:
      opts.noServiceCharge || quickSale ? new Decimal(0) : (settings?.serviceChargePct ?? null),
    vatRegistered: registered && !rateMissing,
  });

  const now = new Date();
  const itemOf = new Map(items.map((i) => [i.id, i]));
  for (const l of out.lines) {
    const code = codeOf.get(l.id)!;
    // Part 4: the margin of a line is on its price without VAT, and only on a known cost. A
    // line not sent yet keeps the margin it was added with until Send costs it.
    const it = itemOf.get(l.id)!;
    const margin =
      it.costTotal !== null && (it.costState === 'KNOWN' || it.costState === 'TYPED')
        ? marginOf(l.net, new Decimal(it.costTotal))
        : {};
    await db.orderItem.update({
      where: { id: l.id },
      data: {
        fate: l.fate as LineFate,
        discountShare: l.discountShare,
        serviceShare: l.serviceShare,
        payable: l.payable,
        taxCodeId: code.id,
        taxRatePct: l.ratePct,
        taxTreatment: l.treatment as DbTaxTreatment,
        taxAmount: l.tax,
        taxOwed: l.taxOwed,
        netAmount: l.net,
        ...margin,
        ...(opts.freeze ? { taxFrozenAt: now } : {}),
      },
    });
  }
  // A voided line carries nothing of the bill.
  const voidedIds = items.filter((i) => i.voidedAt !== null).map((i) => i.id);
  if (voidedIds.length) {
    await db.orderItem.updateMany({
      where: { id: { in: voidedIds } },
      data: {
        discountShare: 0,
        serviceShare: 0,
        payable: 0,
        taxAmount: 0,
        netAmount: 0,
        taxOwed: false,
      },
    });
  }
  await db.order.update({
    where: { id: orderId },
    data: {
      subtotal: out.subtotal,
      discount: out.discount,
      serviceCharge: out.serviceCharge,
      tax: out.tax,
      total: out.total,
      tradingDay: day,
      taxState: registered && !rateMissing ? 'KEPT' : 'NOT_REGISTERED',
    },
  });
  return out;
}
