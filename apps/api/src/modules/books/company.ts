import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ensureCompany } from '../../common/money/bill-store';

type Db = Prisma.TransactionClient;

/** Who is asking, where: the organisation and the branch of the request (BranchContextGuard). */
export interface BooksCtx {
  organizationId: string;
  branchId: string;
}

/**
 * The company whose books a request writes in: the company behind the request's branch. A branch
 * with no company yet gets it now, by T16A's rule (`ensureCompany`); the database gives a new
 * company its chart (migration 20261230110000, trigger `legal_entities_get_the_chart`).
 */
export async function companyOf(db: Db, ctx: BooksCtx): Promise<string> {
  return ensureCompany(db, ctx.organizationId, ctx.branchId);
}

/** A company of this organisation, named by id, or 404. */
export async function companyById(db: Db, orgId: string, legalEntityId: string) {
  const le = await db.legalEntity.findFirst({ where: { id: legalEntityId, orgId } });
  if (!le) throw new NotFoundException('No such company in this organisation');
  return le;
}
