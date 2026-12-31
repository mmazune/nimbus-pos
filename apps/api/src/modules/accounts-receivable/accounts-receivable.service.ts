import { allocateNumber } from '../../common/numbering/allocate';
import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { branchOrOrgScope } from '../../common/scope';
import { clampTake } from '../../common/pagination';
import { LedgerService } from '../ledger/ledger.service';
import { postJournal } from '../books/journal-door';
import { chartAccount, companyForDocument, homeCurrency, moneyPlaceFor } from '../books/accounts';
import { refused } from '../books/refusal';
import { Prisma, InvoiceStatus, ArCreditNoteStatus } from '@prisma/client';
import { CreateCustomerAccountDto } from './dto/create-customer-account.dto';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { CreateReceiptDto } from './dto/create-receipt.dto';
import { CreateArCreditNoteDto } from './dto/create-ar-credit-note.dto';
import { ListAccountsQueryDto } from './dto/list-accounts-query.dto';
import { AgingQueryDto } from './dto/aging-query.dto';

@Injectable()
export class AccountsReceivableService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly ledger: LedgerService,
  ) {}

  // ───────────────────────────────────────────
  // Number generators
  // ───────────────────────────────────────────

  private async nextInvoiceNumber(orgId: string): Promise<string> {
    // One allocator for every number (never "the newest row, plus one").
    return allocateNumber(this.prisma, 'invoice', orgId);
  }

  private async nextReceiptNumber(orgId: string): Promise<string> {
    // One allocator for every number (never "the newest row, plus one").
    return allocateNumber(this.prisma, 'arReceipt', orgId);
  }

  private async nextCreditNoteNumber(orgId: string): Promise<string> {
    // One allocator for every number (never "the newest row, plus one").
    return allocateNumber(this.prisma, 'arCreditNote', orgId);
  }

  // ───────────────────────────────────────────
  // Invoice total math (Decimal-safe)
  // ───────────────────────────────────────────

  computeInvoiceTotals(lines: Array<{ quantity: number; unitPrice: string; taxRate?: number }>): {
    subtotal: Prisma.Decimal;
    taxAmount: Prisma.Decimal;
    totalAmount: Prisma.Decimal;
  } {
    let subtotal = new Prisma.Decimal(0);
    let taxAmount = new Prisma.Decimal(0);

    for (const line of lines) {
      const qty = new Prisma.Decimal(line.quantity);
      const price = new Prisma.Decimal(line.unitPrice);
      const rate = new Prisma.Decimal(line.taxRate ?? 0);

      const lineCost = qty.mul(price);
      const lineTax = lineCost.mul(rate).div(100);

      subtotal = subtotal.add(lineCost);
      taxAmount = taxAmount.add(lineTax);
    }

    return {
      subtotal,
      taxAmount,
      totalAmount: subtotal.add(taxAmount),
    };
  }

  // ───────────────────────────────────────────
  // Aging bucket calculation (date-based)
  // ───────────────────────────────────────────

  /**
   * Compute bucket key from days overdue.
   * Returns: 'current' | '1_30' | '31_60' | '61_90' | '90_plus'
   */
  computeAgingBucket(dueDate: Date, asOf: Date): string {
    const daysOverdue = Math.floor((asOf.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
    if (daysOverdue <= 0) return 'current';
    if (daysOverdue <= 30) return '1_30';
    if (daysOverdue <= 60) return '31_60';
    if (daysOverdue <= 90) return '61_90';
    return '90_plus';
  }

  // ───────────────────────────────────────────
  // Customer Account CRUD
  // ───────────────────────────────────────────

  async createCustomerAccount(params: {
    orgId: string;
    branchId?: string;
    userId: string;
    dto: CreateCustomerAccountDto;
  }) {
    const { orgId, branchId, userId, dto } = params;

    if (dto.code) {
      const existing = await this.prisma.customerAccount.findFirst({
        where: { orgId, code: dto.code },
      });
      if (existing) {
        throw new ConflictException(`Customer account with code "${dto.code}" already exists`);
      }
    }

    const account = await this.prisma.customerAccount.create({
      data: {
        orgId,
        branchId: branchId || null,
        name: dto.name,
        code: dto.code || null,
        type: dto.type || 'INDIVIDUAL',
        status: 'ACTIVE',
        contactName: dto.contactName || null,
        email: dto.email || null,
        phone: dto.phone || null,
        address: dto.address || null,
        taxId: dto.taxId || null,
        currencyCode: dto.currencyCode || 'USD',
        creditLimit: dto.creditLimit ? new Prisma.Decimal(dto.creditLimit) : null,
        openBalance: new Prisma.Decimal(0),
        notes: dto.notes || null,
        createdById: userId,
      },
    });

    await this.audit.log({
      action: 'CUSTOMER_ACCOUNT_CREATED',
      actorUserId: userId,
      entityType: 'CustomerAccount',
      entityId: account.id,
      metadata: {
        orgId,
        // Audit event previously never stamped branchId — see the C-26 defect class.
        branchId: branchId || null,
        name: account.name,
        code: account.code,
        type: account.type,
      },
    });

    return account;
  }

  async listCustomerAccounts(params: {
    orgId: string;
    branchId?: string;
    query: ListAccountsQueryDto;
  }) {
    const { orgId, branchId, query } = params;
    const { status, type, branchId: branchIdFilter, skip = 0 } = query;
    const take = clampTake(query.take, 50);

    // PC-03 (extension): this honoured only the OPTIONAL `?branchId=` query
    // param and ignored `X-Branch-Id` entirely, so the default read was
    // org-wide. The header now scopes it; the query param survives as a
    // narrowing filter inside that scope and can no longer be used to read
    // another branch (an unmatched value simply returns nothing).
    const where: Prisma.CustomerAccountWhereInput = {
      orgId,
      ...branchOrOrgScope(branchId, 'customer account'),
    };
    if (status) where.status = status as any;
    if (type) where.type = type as any;
    if (branchIdFilter) where.branchId = branchIdFilter;

    const [data, total] = await Promise.all([
      this.prisma.customerAccount.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: Number(skip),
        take,
        include: {
          _count: { select: { invoices: true } },
        },
      }),
      this.prisma.customerAccount.count({ where }),
    ]);

    return { data, total, skip: Number(skip), take: Number(take) };
  }

  async getCustomerAccount(params: { orgId: string; branchId?: string; accountId: string }) {
    const account = await this.prisma.customerAccount.findFirst({
      where: {
        id: params.accountId,
        orgId: params.orgId,
        ...branchOrOrgScope(params.branchId, 'customer account'),
      },
      include: {
        _count: { select: { invoices: true, receipts: true, creditNotes: true } },
      },
    });
    if (!account) throw new NotFoundException('Customer account not found');
    return account;
  }

  // ───────────────────────────────────────────
  // Invoice Workflow
  // ───────────────────────────────────────────

  async createInvoice(params: {
    orgId: string;
    branchId?: string;
    userId: string;
    dto: CreateInvoiceDto;
  }) {
    const { orgId, branchId, userId, dto } = params;

    // Validate customer account (PC-03 — branch-scoped, so an invoice cannot be
    // raised against another branch's customer; org-level accounts stay usable).
    const account = await this.prisma.customerAccount.findFirst({
      where: {
        id: dto.customerAccountId,
        orgId,
        status: 'ACTIVE',
        ...branchOrOrgScope(branchId, 'customer account'),
      },
    });
    if (!account) {
      throw new NotFoundException('Customer account not found or inactive');
    }

    if (!dto.lines || dto.lines.length === 0) {
      throw new BadRequestException('Invoice must have at least one line');
    }

    // Compute totals
    const { subtotal, taxAmount, totalAmount } = this.computeInvoiceTotals(dto.lines);

    const invoiceNumber = await this.nextInvoiceNumber(orgId);
    const currency = dto.currencyCode || account.currencyCode || 'USD';

    const invoice = await this.prisma.invoice.create({
      data: {
        orgId,
        branchId: branchId || null,
        customerAccountId: dto.customerAccountId,
        invoiceNumber,
        status: 'ISSUED',
        sourceType: (dto.sourceType as any) || 'MANUAL',
        sourceDocumentId: dto.sourceDocumentId || null,
        invoiceDate: new Date(dto.invoiceDate),
        issueDate: new Date(),
        dueDate: new Date(dto.dueDate),
        currencyCode: currency,
        subtotal,
        taxAmount,
        totalAmount,
        outstandingBalance: totalAmount,
        issuedAt: new Date(),
        issuedById: userId,
        notes: dto.notes || null,
        createdById: userId,
        lines: {
          create: dto.lines.map((line) => {
            const qty = new Prisma.Decimal(line.quantity);
            const price = new Prisma.Decimal(line.unitPrice);
            const rate = new Prisma.Decimal(line.taxRate ?? 0);
            const lineCost = qty.mul(price);
            const lineTax = lineCost.mul(rate).div(100);
            return {
              orgId,
              description: line.description,
              quantity: qty,
              unitPrice: price,
              taxRate: rate,
              taxAmount: lineTax,
              lineTotal: lineCost.add(lineTax),
              accountId: line.accountId || null,
              costCenterId: line.costCenterId || null,
            };
          }),
        },
      },
      include: {
        lines: true,
        customerAccount: { select: { id: true, name: true, code: true, type: true } },
      },
    });

    // Update account open balance
    await this.prisma.customerAccount.update({
      where: { id: dto.customerAccountId },
      data: { openBalance: { increment: totalAmount } },
    });

    await this.audit.log({
      action: 'INVOICE_CREATED',
      actorUserId: userId,
      entityType: 'Invoice',
      entityId: invoice.id,
      metadata: {
        orgId,
        // Audit event previously never stamped branchId — see the C-26 defect class.
        branchId: branchId || null,
        invoiceNumber,
        customerAccountId: dto.customerAccountId,
        totalAmount: totalAmount.toString(),
        sourceType: invoice.sourceType,
      },
    });

    return invoice;
  }

  async listInvoices(params: {
    orgId: string;
    branchId?: string;
    customerAccountId?: string;
    status?: InvoiceStatus;
    skip?: number;
    take?: number;
  }) {
    const { orgId, branchId, customerAccountId, status, skip = 0 } = params;
    const take = clampTake(params.take, 50);
    const where: Prisma.InvoiceWhereInput = { orgId, ...branchOrOrgScope(branchId, 'invoice') };
    if (customerAccountId) where.customerAccountId = customerAccountId;
    if (status) where.status = status;

    const [data, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        include: {
          customerAccount: { select: { id: true, name: true, code: true, type: true } },
          lines: true,
          _count: { select: { receiptAllocs: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.invoice.count({ where }),
    ]);

    return { data, total, skip, take };
  }

  // PC-03: detail resolved by `orgId` alone while its list was branch-scoped.
  async getInvoice(params: { orgId: string; branchId?: string; invoiceId: string }) {
    const invoice = await this.prisma.invoice.findFirst({
      where: {
        id: params.invoiceId,
        orgId: params.orgId,
        ...branchOrOrgScope(params.branchId, 'invoice'),
      },
      include: {
        customerAccount: true,
        lines: true,
        issuedBy: { select: { id: true, firstName: true, lastName: true } },
        receiptAllocs: {
          include: {
            receipt: {
              select: {
                id: true,
                receiptNumber: true,
                receiptDate: true,
                amount: true,
                status: true,
                paymentMethod: true,
              },
            },
          },
        },
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }

  // ───────────────────────────────────────────
  // Receipt + Allocation
  // ───────────────────────────────────────────

  async createReceipt(params: {
    orgId: string;
    branchId?: string;
    userId: string;
    dto: CreateReceiptDto;
  }) {
    const { orgId, branchId, userId, dto } = params;

    // Validate customer account (PC-03 — branch-scoped).
    const account = await this.prisma.customerAccount.findFirst({
      where: {
        id: dto.customerAccountId,
        orgId,
        ...branchOrOrgScope(branchId, 'customer account'),
      },
    });
    if (!account) {
      throw new NotFoundException('Customer account not found');
    }

    if (!dto.allocations || dto.allocations.length === 0) {
      throw new BadRequestException('Receipt must allocate to at least one invoice');
    }

    const totalReceipt = new Prisma.Decimal(dto.amount);
    if (totalReceipt.lte(0)) {
      throw new BadRequestException('Receipt amount must be positive');
    }

    // Validate allocations sum
    let allocTotal = new Prisma.Decimal(0);
    for (const alloc of dto.allocations) {
      const allocAmt = new Prisma.Decimal(alloc.amount);
      if (allocAmt.lte(0)) {
        throw new BadRequestException(
          `Allocation amount for invoice ${alloc.invoiceId} must be positive`,
        );
      }
      allocTotal = allocTotal.add(allocAmt);
    }

    if (!allocTotal.equals(totalReceipt)) {
      throw new BadRequestException(
        `Allocation total (${allocTotal}) must equal receipt amount (${totalReceipt})`,
      );
    }

    // Fetch all referenced invoices
    const invoiceIds = dto.allocations.map((a) => a.invoiceId);
    const invoices = await this.prisma.invoice.findMany({
      where: { id: { in: invoiceIds }, orgId, ...branchOrOrgScope(branchId, 'invoice') },
    });
    const invoiceMap = new Map(invoices.map((inv) => [inv.id, inv]));

    for (const alloc of dto.allocations) {
      const inv = invoiceMap.get(alloc.invoiceId);
      if (!inv) {
        throw new NotFoundException(`Invoice ${alloc.invoiceId} not found`);
      }
      if (inv.customerAccountId !== dto.customerAccountId) {
        throw new BadRequestException(
          `Invoice ${alloc.invoiceId} does not belong to this customer account`,
        );
      }
      if (inv.status !== 'ISSUED' && inv.status !== 'PARTIALLY_PAID') {
        throw new BadRequestException(
          `Invoice ${alloc.invoiceId} is in status "${inv.status}" — only ISSUED or PARTIALLY_PAID invoices can receive payments`,
        );
      }
      const allocAmt = new Prisma.Decimal(alloc.amount);
      if (allocAmt.gt(inv.outstandingBalance)) {
        throw new BadRequestException(
          `Allocation of ${allocAmt} exceeds outstanding balance of ${inv.outstandingBalance} for invoice ${alloc.invoiceId}`,
        );
      }
    }

    const receiptNumber = await this.nextReceiptNumber(orgId);
    const currency = dto.currencyCode || account.currencyCode || 'USD';

    // Execute in transaction: create receipt + allocations + update invoices
    const receipt = await this.prisma.$transaction(async (tx) => {
      const rcp = await tx.arReceipt.create({
        data: {
          orgId,
          branchId: branchId || null,
          customerAccountId: dto.customerAccountId,
          receiptNumber,
          status: 'PENDING',
          receiptDate: new Date(dto.receiptDate),
          currencyCode: currency,
          amount: totalReceipt,
          remainingAmount: new Prisma.Decimal(0),
          paymentMethod: dto.paymentMethod,
          reference: dto.reference || null,
          notes: dto.notes || null,
          receivedById: userId,
        },
      });

      for (const alloc of dto.allocations) {
        const inv = invoiceMap.get(alloc.invoiceId)!;
        const allocAmt = new Prisma.Decimal(alloc.amount);
        const newOutstanding = inv.outstandingBalance.sub(allocAmt);

        await tx.receiptAllocation.create({
          data: {
            orgId,
            receiptId: rcp.id,
            invoiceId: alloc.invoiceId,
            allocatedAmount: allocAmt,
          },
        });

        const newStatus = newOutstanding.lte(0) ? ('PAID' as const) : ('PARTIALLY_PAID' as const);

        await tx.invoice.update({
          where: { id: alloc.invoiceId },
          data: {
            outstandingBalance: newOutstanding.lte(0) ? new Prisma.Decimal(0) : newOutstanding,
            status: newStatus,
          },
        });
      }

      // Update account open balance
      await tx.customerAccount.update({
        where: { id: dto.customerAccountId },
        data: { openBalance: { decrement: totalReceipt } },
      });

      return rcp;
    });

    // L1 part 4 (L1-D10): the journal is written by the one door, and the receipt is marked
    // POSTED in the same transaction as its journal. A receipt never stands POSTED with no
    // journal behind it: a refused posting leaves it PENDING.
    let journalEntryId: string | null = null;
    try {
      journalEntryId = await refused(() =>
        this.prisma.$transaction(async (tx) => {
          const id = await this.postReceiptToGL(tx, {
            orgId,
            branchId,
            userId,
            receiptId: receipt.id,
            receiptNumber,
            amount: totalReceipt,
            currency,
            date: receipt.receiptDate.toISOString().slice(0, 10),
            method: dto.paymentMethod,
            customerAccountId: dto.customerAccountId,
            debitAccountId: dto.debitAccountId,
            arAccountId: dto.arAccountId,
          });
          await tx.arReceipt.update({
            where: { id: receipt.id },
            data: { status: 'POSTED', journalEntryId: id },
          });
          return id;
        }),
      );
    } catch (glErr: any) {
      await this.audit.log({
        action: 'AR_RECEIPT_GL_POSTING_FAILED',
        actorUserId: userId,
        entityType: 'ArReceipt',
        entityId: receipt.id,
        metadata: {
          orgId,
          // Audit event previously never stamped branchId — see the C-26 defect class.
          branchId: branchId || null,
          receiptNumber,
          error: glErr?.message || String(glErr),
        },
      });
    }

    await this.audit.log({
      action: 'AR_RECEIPT_CREATED',
      actorUserId: userId,
      entityType: 'ArReceipt',
      entityId: receipt.id,
      metadata: {
        orgId,
        // Audit event previously never stamped branchId — see the C-26 defect class.
        branchId: branchId || null,
        receiptNumber,
        customerAccountId: dto.customerAccountId,
        amount: totalReceipt.toString(),
        invoiceCount: dto.allocations.length,
        glPosted: !!journalEntryId,
      },
    });

    const result = await this.prisma.arReceipt.findFirst({
      where: { id: receipt.id },
      include: {
        allocations: {
          include: {
            invoice: {
              select: { id: true, invoiceNumber: true, status: true, outstandingBalance: true },
            },
          },
        },
        customerAccount: { select: { id: true, name: true, code: true } },
      },
    });

    return result;
  }

  /**
   * L1 part 4: a customer's receipt posts through the one door, inside the caller's transaction
   * (P-22b: Dr the money place by method; Cr 1310 Customers who pay later, the customer named as
   * the party). Accounts named by the caller are used when given; the database refuses one that
   * is not of this company (G-4). Never "posted with nothing behind it". Returns the entry's id.
   */
  private async postReceiptToGL(
    tx: Prisma.TransactionClient,
    params: {
      orgId: string;
      branchId?: string;
      userId: string;
      receiptId: string;
      receiptNumber: string;
      amount: Prisma.Decimal;
      currency: string;
      date: string;
      method?: string;
      customerAccountId: string;
      debitAccountId?: string;
      arAccountId?: string;
    },
  ): Promise<string> {
    const { orgId, branchId, userId, receiptId, receiptNumber, amount } = params;
    const le = await companyForDocument(tx, orgId, branchId);
    const home = await homeCurrency(tx, le);
    if (params.currency !== home) {
      throw new Error(`A receipt in ${params.currency} waits for its rate: the books of this company are in ${home}`);
    }
    const place = await moneyPlaceFor(tx, le, params.method);
    const debitAccountId = params.debitAccountId || place.accountId;
    const arAccountId = params.arAccountId || (await chartAccount(tx, le, '1310'));
    const { entry } = await postJournal(tx, {
      orgId,
      legalEntityId: le,
      branchId: branchId ?? null,
      date: params.date,
      words: `Customer paid, ${receiptNumber}`,
      reference: receiptNumber,
      paper: { type: 'AR_RECEIPT', id: receiptId },
      eventKey: `AR_RECEIPT:${receiptId}`,
      ruleKey: 'P-22b',
      byHand: false,
      makerId: userId,
      kind: 'EVENT',
      currencyCode: home,
      lines: [
        { accountId: debitAccountId, direction: 'DEBIT', amount, description: `Money in, ${receiptNumber}` },
        {
          accountId: arAccountId,
          direction: 'CREDIT',
          amount,
          partyType: 'CUSTOMER',
          partyId: params.customerAccountId,
          description: `The customer's debt cleared, ${receiptNumber}`,
        },
      ],
    });
    return entry.id;
  }

  // ───────────────────────────────────────────
  // AR Aging
  // ───────────────────────────────────────────

  /**
   * PC-03 (extension): aged every branch's open invoices while
   * `GET /ar/invoices` returned one branch's, so the aging summary and the
   * invoice list beneath it could not be reconciled. Now computed over the
   * same scope as the list.
   *
   * F1 (backend gap batch 3): `summary.*` used to be reduced from
   * `openInvoices` — the paginated page fetched below for the `accounts`
   * breakdown — while `total` came from a separate full-`where` count. A
   * bounded read (`?take=1`) therefore printed an understated branch
   * receivable balance: measured live at `43e1cf1` on Tapas Downtown,
   * `?take=1` returned `total: 5` beside `summary.totalOutstanding: 599,800`,
   * where the true branch figure is `9,106,400`. `summary` is now reduced
   * from a SEPARATE, unpaginated, minimal-column query over the identical
   * `where` — independent of `skip`/`take` — mirroring how `ap/aging`
   * (which has no pagination at all) is already correct by construction.
   * `accounts`/`invoices` stay paginated for display; only the grand totals
   * are guaranteed page-size-independent.
   */
  async getAgingSummary(params: { orgId: string; branchId?: string; query: AgingQueryDto }) {
    const { orgId, branchId, query } = params;
    const asOf = query.asOf ? new Date(query.asOf) : new Date();
    const skip = Number(query.skip ?? 0);
    const take = clampTake(query.take, 50);

    const where: Prisma.InvoiceWhereInput = {
      orgId,
      ...branchOrOrgScope(branchId, 'AR aging'),
      status: { in: ['ISSUED', 'PARTIALLY_PAID'] },
      outstandingBalance: { gt: 0 },
    };
    if (query.customerAccountId) {
      where.customerAccountId = query.customerAccountId;
    }

    const [openInvoices, total, allOpenInvoicesForSummary] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        include: {
          customerAccount: { select: { id: true, name: true, code: true, type: true } },
        },
        orderBy: [{ customerAccountId: 'asc' }, { dueDate: 'asc' }],
        skip,
        take,
      }),
      this.prisma.invoice.count({ where }),
      // Unpaginated — every open invoice in `where`, minimal columns
      // only, used SOLELY to compute the grand-total buckets below. Never
      // exposed row-by-row; the paginated `openInvoices` above still backs
      // the `accounts`/`invoices` display breakdown.
      this.prisma.invoice.findMany({
        where,
        select: { dueDate: true, outstandingBalance: true },
      }),
    ]);

    // Build per-account aging bucket summary
    const accountMap = new Map<
      string,
      {
        customerAccountId: string;
        customerAccountName: string;
        customerAccountCode: string | null;
        customerAccountType: string;
        current: Prisma.Decimal;
        bucket_1_30: Prisma.Decimal;
        bucket_31_60: Prisma.Decimal;
        bucket_61_90: Prisma.Decimal;
        bucket_90_plus: Prisma.Decimal;
        totalOutstanding: Prisma.Decimal;
        invoices: Array<{
          invoiceId: string;
          invoiceNumber: string;
          dueDate: Date;
          outstandingBalance: Prisma.Decimal;
          agingBucket: string;
          daysOverdue: number;
        }>;
      }
    >();

    for (const inv of openInvoices) {
      const bucket = this.computeAgingBucket(inv.dueDate, asOf);
      const daysOverdue = Math.max(
        0,
        Math.floor((asOf.getTime() - inv.dueDate.getTime()) / (1000 * 60 * 60 * 24)),
      );
      const outstanding = inv.outstandingBalance;

      if (!accountMap.has(inv.customerAccountId)) {
        accountMap.set(inv.customerAccountId, {
          customerAccountId: inv.customerAccountId,
          customerAccountName: inv.customerAccount.name,
          customerAccountCode: inv.customerAccount.code,
          customerAccountType: inv.customerAccount.type,
          current: new Prisma.Decimal(0),
          bucket_1_30: new Prisma.Decimal(0),
          bucket_31_60: new Prisma.Decimal(0),
          bucket_61_90: new Prisma.Decimal(0),
          bucket_90_plus: new Prisma.Decimal(0),
          totalOutstanding: new Prisma.Decimal(0),
          invoices: [],
        });
      }

      const acctEntry = accountMap.get(inv.customerAccountId)!;
      acctEntry.totalOutstanding = acctEntry.totalOutstanding.add(outstanding);

      switch (bucket) {
        case 'current':
          acctEntry.current = acctEntry.current.add(outstanding);
          break;
        case '1_30':
          acctEntry.bucket_1_30 = acctEntry.bucket_1_30.add(outstanding);
          break;
        case '31_60':
          acctEntry.bucket_31_60 = acctEntry.bucket_31_60.add(outstanding);
          break;
        case '61_90':
          acctEntry.bucket_61_90 = acctEntry.bucket_61_90.add(outstanding);
          break;
        case '90_plus':
          acctEntry.bucket_90_plus = acctEntry.bucket_90_plus.add(outstanding);
          break;
      }

      acctEntry.invoices.push({
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        dueDate: inv.dueDate,
        outstandingBalance: outstanding,
        agingBucket: bucket,
        daysOverdue,
      });
    }

    // Per-account rows for the CURRENT page only — display breakdown, not the
    // source of the grand totals below.
    const accounts = Array.from(accountMap.values()).map((a) => ({
      ...a,
      current: a.current.toString(),
      bucket_1_30: a.bucket_1_30.toString(),
      bucket_31_60: a.bucket_31_60.toString(),
      bucket_61_90: a.bucket_61_90.toString(),
      bucket_90_plus: a.bucket_90_plus.toString(),
      totalOutstanding: a.totalOutstanding.toString(),
    }));

    // Grand totals reduced from `allOpenInvoicesForSummary` — the
    // UNPAGINATED fetch over the identical `where` — so `summary.*` is
    // identical no matter what `skip`/`take` the caller asked for.
    let grandCurrent = new Prisma.Decimal(0);
    let grand1_30 = new Prisma.Decimal(0);
    let grand31_60 = new Prisma.Decimal(0);
    let grand61_90 = new Prisma.Decimal(0);
    let grand90Plus = new Prisma.Decimal(0);
    let grandTotal = new Prisma.Decimal(0);

    for (const inv of allOpenInvoicesForSummary) {
      const bucket = this.computeAgingBucket(inv.dueDate, asOf);
      const outstanding = inv.outstandingBalance;
      grandTotal = grandTotal.add(outstanding);
      switch (bucket) {
        case 'current':
          grandCurrent = grandCurrent.add(outstanding);
          break;
        case '1_30':
          grand1_30 = grand1_30.add(outstanding);
          break;
        case '31_60':
          grand31_60 = grand31_60.add(outstanding);
          break;
        case '61_90':
          grand61_90 = grand61_90.add(outstanding);
          break;
        case '90_plus':
          grand90Plus = grand90Plus.add(outstanding);
          break;
      }
    }

    return {
      asOf: asOf.toISOString().split('T')[0],
      total,
      skip,
      take,
      summary: {
        current: grandCurrent.toString(),
        bucket_1_30: grand1_30.toString(),
        bucket_31_60: grand31_60.toString(),
        bucket_61_90: grand61_90.toString(),
        bucket_90_plus: grand90Plus.toString(),
        totalOutstanding: grandTotal.toString(),
      },
      accounts,
    };
  }

  // ───────────────────────────────────────────
  // AR Credit Notes
  // ───────────────────────────────────────────

  async createArCreditNote(params: {
    orgId: string;
    branchId?: string;
    userId: string;
    dto: CreateArCreditNoteDto;
  }) {
    const { orgId, branchId, userId, dto } = params;

    const account = await this.prisma.customerAccount.findFirst({
      where: {
        id: dto.customerAccountId,
        orgId,
        ...branchOrOrgScope(branchId, 'customer account'),
      },
    });
    if (!account) {
      throw new NotFoundException('Customer account not found');
    }

    if (dto.invoiceId) {
      const inv = await this.prisma.invoice.findFirst({
        where: {
          id: dto.invoiceId,
          orgId,
          customerAccountId: dto.customerAccountId,
          ...branchOrOrgScope(branchId, 'invoice'),
        },
      });
      if (!inv) {
        throw new NotFoundException(
          'Invoice not found or does not belong to this customer account',
        );
      }
    }

    const amount = new Prisma.Decimal(dto.amount);
    if (amount.lte(0)) {
      throw new BadRequestException('Credit note amount must be positive');
    }

    const creditNoteNumber = await this.nextCreditNoteNumber(orgId);
    const currency = dto.currencyCode || account.currencyCode || 'USD';

    const creditNote = await this.prisma.arCreditNote.create({
      data: {
        orgId,
        branchId: branchId || null,
        customerAccountId: dto.customerAccountId,
        invoiceId: dto.invoiceId || null,
        creditNoteNumber,
        status: 'OPEN',
        creditNoteDate: new Date(dto.creditNoteDate),
        currencyCode: currency,
        amount,
        appliedAmount: new Prisma.Decimal(0),
        remainingAmount: amount,
        reason: dto.reason || null,
        notes: dto.notes || null,
        issuedById: userId,
      },
      include: {
        customerAccount: { select: { id: true, name: true, code: true, type: true } },
        invoice: { select: { id: true, invoiceNumber: true, status: true } },
        issuedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    await this.audit.log({
      action: 'AR_CREDIT_NOTE_CREATED',
      actorUserId: userId,
      entityType: 'ArCreditNote',
      entityId: creditNote.id,
      metadata: {
        orgId,
        // Audit event previously never stamped branchId — see the C-26 defect class.
        branchId: branchId || null,
        creditNoteNumber,
        customerAccountId: dto.customerAccountId,
        amount: amount.toString(),
        invoiceId: dto.invoiceId || null,
      },
    });

    return creditNote;
  }

  async listArCreditNotes(params: {
    orgId: string;
    branchId?: string;
    customerAccountId?: string;
    status?: ArCreditNoteStatus;
    skip?: number;
    take?: number;
  }) {
    const { orgId, branchId, customerAccountId, status, skip = 0 } = params;
    const take = clampTake(params.take, 50);
    // PC-03: proven live — 1 row returned under X-Branch-Id=ROOFTOP, and it
    // belonged to TAPAS.
    const where: Prisma.ArCreditNoteWhereInput = {
      orgId,
      ...branchOrOrgScope(branchId, 'AR credit note'),
    };
    if (customerAccountId) where.customerAccountId = customerAccountId;
    if (status) where.status = status;

    const [data, total] = await Promise.all([
      this.prisma.arCreditNote.findMany({
        where,
        include: {
          customerAccount: { select: { id: true, name: true, code: true } },
          invoice: { select: { id: true, invoiceNumber: true, status: true } },
          issuedBy: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.arCreditNote.count({ where }),
    ]);

    return { data, total, skip, take };
  }
}
