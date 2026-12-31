import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ensureCompany } from '../../common/money/bill-store';

type Db = Prisma.TransactionClient;

/** The company a document of the organisation posts in: its branch's company, or the organisation's only one. */
export async function companyForDocument(
  db: Db,
  orgId: string,
  branchId?: string | null,
): Promise<string> {
  if (branchId) return ensureCompany(db, orgId, branchId);
  const all = await db.legalEntity.findMany({ where: { orgId }, select: { id: true }, take: 2 });
  if (all.length === 1) return all[0].id;
  throw new ConflictException(
    'This paper names no branch, and its organisation has no single company to post in',
  );
}

/** An account of the company's chart by its number (2010, 1210 …). */
export async function chartAccount(db: Db, legalEntityId: string, code: string): Promise<string> {
  const a = await db.account.findFirst({ where: { legalEntityId, code }, select: { id: true } });
  if (!a) throw new ConflictException(`The chart of this company has no account ${code}`);
  return a.id;
}

/**
 * Where money of a paper rests, by how it moved (P-51 a/b/c, P-22b): cash in the safe, mobile
 * money in the MTN wallet, anything else through the bank. The rule key says which line of the
 * rule it is.
 */
export async function moneyPlaceFor(
  db: Db,
  legalEntityId: string,
  method: string | null | undefined,
) {
  const m = (method ?? '').toUpperCase();
  if (m === 'CASH') return { accountId: await chartAccount(db, legalEntityId, '1020'), rule: 'a' };
  if (m === 'MOMO' || m === 'MOBILE_MONEY' || m === 'MTN' || m === 'MOBILE') {
    return { accountId: await chartAccount(db, legalEntityId, '1110'), rule: 'b' };
  }
  return { accountId: await chartAccount(db, legalEntityId, '1210'), rule: 'c' };
}

/** The company's home currency: a paper in another currency waits for its rate (L4). */
export async function homeCurrency(db: Db, legalEntityId: string): Promise<string> {
  const le = await db.legalEntity.findUniqueOrThrow({
    where: { id: legalEntityId },
    select: { homeCurrency: true },
  });
  return le.homeCurrency;
}
