import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { BooksCtx, companyOf } from './company';
import { refused } from './refusal';

/**
 * L1 part 1: the chart of a company. Accounts are renamed, moved under another, put away and
 * brought back; never deleted. Their type is frozen once they have a line (the database's
 * `accounts_l1_guard`). B-COA-002 to B-COA-005 of actions.json.
 */
@Injectable()
export class BooksChartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async account(ctx: BooksCtx, id: string) {
    const le = await companyOf(this.prisma as unknown as Prisma.TransactionClient, ctx);
    const a = await this.prisma.account.findFirst({
      where: { id, orgId: ctx.organizationId, legalEntityId: le },
    });
    if (!a) throw new NotFoundException('No such account in the books of this company');
    return a;
  }

  /** B-COA-002: start from the ready chart. The company has it from birth; this adds what is missing. */
  async readyList(userId: string, ctx: BooksCtx) {
    const le = await companyOf(this.prisma as unknown as Prisma.TransactionClient, ctx);
    const r = await this.prisma.$queryRaw<{ n: number }[]>`SELECT l1_chart_for_company(${le}) AS n`;
    const added = Number(r[0]?.n ?? 0);
    const total = await this.prisma.account.count({ where: { legalEntityId: le } });
    await this.audit.log({
      action: 'CHART_READY_LIST',
      actorUserId: userId,
      entityType: 'LegalEntity',
      entityId: le,
      metadata: { orgId: ctx.organizationId, branchId: ctx.branchId, added, total },
    });
    return { legalEntityId: le, added, accounts: total };
  }

  /** B-COA-004: rename an account, or move it under another of the same company. */
  async edit(
    userId: string,
    ctx: BooksCtx,
    id: string,
    dto: {
      name?: string;
      formalName?: string;
      parentAccountId?: string | null;
      notes?: string;
      accountType?: string;
    },
  ) {
    const a = await this.account(ctx, id);
    if (dto.parentAccountId) {
      if (dto.parentAccountId === id)
        throw new BadRequestException('An account cannot sit under itself');
      const p = await this.prisma.account.findFirst({
        where: { id: dto.parentAccountId, legalEntityId: a.legalEntityId },
      });
      if (!p) throw new BadRequestException('The account to move it under is not in this company');
    }
    const data: Prisma.AccountUncheckedUpdateInput = {};
    if (dto.name !== undefined) {
      if (!dto.name.trim()) throw new BadRequestException('An account needs a name');
      data.name = dto.name.trim();
    }
    if (dto.formalName !== undefined) data.formalName = dto.formalName.trim() || null;
    if (dto.parentAccountId !== undefined) data.parentAccountId = dto.parentAccountId || null;
    if (dto.notes !== undefined) data.notes = dto.notes;
    if (dto.accountType !== undefined) data.accountType = dto.accountType as any;
    if (Object.keys(data).length === 0) throw new BadRequestException('Nothing to change');
    const updated = await refused(() => this.prisma.account.update({ where: { id }, data }));
    await this.audit.log({
      action: 'ACCOUNT_EDITED',
      actorUserId: userId,
      entityType: 'Account',
      entityId: id,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        code: a.code,
        before: {
          name: a.name,
          formalName: a.formalName,
          parentAccountId: a.parentAccountId,
          accountType: a.accountType,
        },
        after: {
          name: updated.name,
          formalName: updated.formalName,
          parentAccountId: updated.parentAccountId,
          accountType: updated.accountType,
        },
      },
    });
    return updated;
  }

  /** B-COA-005: put an account away (rested): it keeps its lines and takes no more. Or bring it back. */
  async putAway(userId: string, ctx: BooksCtx, id: string, away: boolean, reason?: string) {
    const a = await this.account(ctx, id);
    if (!away && a.mergedIntoId) {
      throw new BadRequestException(
        'A merged account stays put away: its lines are read under the account it was merged into',
      );
    }
    if (away && !reason?.trim()) throw new BadRequestException('Say why it is put away');
    const updated = await this.prisma.account.update({
      where: { id },
      data: { archivedAt: away ? new Date() : null },
    });
    await this.audit.log({
      action: away ? 'ACCOUNT_PUT_AWAY' : 'ACCOUNT_BROUGHT_BACK',
      actorUserId: userId,
      entityType: 'Account',
      entityId: id,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        code: a.code,
        reason: reason?.trim() ?? null,
      },
    });
    return updated;
  }
}
