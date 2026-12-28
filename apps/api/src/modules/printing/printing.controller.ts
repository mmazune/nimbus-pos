import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { ActorLike } from '../../common/auth';
import { keyed } from '../../common/idempotent/keyed';
import { WriteGuardService } from '../write-guard';
import { PrintingService } from './printing.service';

export class PrintDto {
  /** The station whose queue takes the job (BILL and RECEIPT by default). */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  station?: string;
}
export class FailedDto {
  @IsString()
  @MaxLength(300)
  error!: string;
}

const ctx = (req: Request) => (req as any).branchContext;
const format = (f?: string) => (f === 'pdf' ? 'pdf' : 'html');

/**
 * T13 phase 4 — printing without a driver. A bill, a receipt and a copy are printed by anyone who
 * writes orders (a waiter only her own table's); a station's queue is read, taken and answered
 * by anyone who reads orders in the branch, and a taken job is answered only by its taker. Documents are 80 mm HTML (`?format=html`, the default) or PDF.
 */
@Controller()
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class PrintingController {
  constructor(
    private readonly printing: PrintingService,
    private readonly writeGuard: WriteGuardService,
  ) {}

  @Get('pos/orders/:id/bill')
  @Permissions('pos:orders:read')
  billState(@Param('id') id: string, @Req() req: Request) {
    return this.printing.billState(ctx(req), id);
  }

  @Post('pos/orders/:id/bill/print')
  @HttpCode(201)
  @Permissions('pos:orders:write')
  printBill(
    @Param('id') id: string,
    @Body() dto: PrintDto,
    @CurrentUser() u: ActorLike,
    @Req() req: Request,
  ) {
    return keyed(this.writeGuard, req, 'print.bill', { id, dto }, () =>
      this.printing.printBill(ctx(req), u, id, dto.station || 'BILL'),
    );
  }

  @Post('pos/orders/:id/receipt/print')
  @HttpCode(201)
  @Permissions('pos:orders:write')
  printReceipt(
    @Param('id') id: string,
    @Body() dto: PrintDto,
    @CurrentUser() u: ActorLike,
    @Req() req: Request,
  ) {
    return keyed(this.writeGuard, req, 'print.receipt', { id, dto }, () =>
      this.printing.printReceipt(ctx(req), u, id, dto.station || 'RECEIPT'),
    );
  }

  @Get('print/bills/:id')
  @Permissions('pos:orders:read')
  async bill(
    @Param('id') id: string,
    @Query('format') f: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const doc = await this.printing.billDocument(ctx(req), id, format(f));
    this.send(res, doc, format(f), `bill-${id}`);
  }

  @Get('print/receipts/:orderId')
  @Permissions('pos:orders:read')
  async receipt(
    @Param('orderId') id: string,
    @Query('format') f: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const doc = await this.printing.receiptDocument(ctx(req), id, format(f));
    this.send(res, doc, format(f), `receipt-${id}`);
  }

  private send(res: Response, doc: string | Buffer, f: 'html' | 'pdf', name: string) {
    if (f === 'pdf') {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${name}.pdf"`);
    } else {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
    }
    res.status(200).send(doc);
  }

  @Get('print-jobs')
  @Permissions('pos:orders:read')
  list(@Query('station') station: string, @Query('status') status: string, @Req() req: Request) {
    return this.printing.list(ctx(req), station || undefined, status || undefined);
  }

  @Post('print-jobs/next')
  @HttpCode(200)
  @Permissions('pos:orders:read')
  next(@Query('station') station: string, @CurrentUser() u: ActorLike, @Req() req: Request) {
    return this.printing.next(ctx(req), u, station);
  }

  @Post('print-jobs/:id/printed')
  @HttpCode(200)
  @Permissions('pos:orders:read')
  printed(@Param('id') id: string, @CurrentUser() u: ActorLike, @Req() req: Request) {
    return this.printing.printed(ctx(req), u, id);
  }

  @Post('print-jobs/:id/failed')
  @HttpCode(200)
  @Permissions('pos:orders:read')
  failed(
    @Param('id') id: string,
    @Body() dto: FailedDto,
    @CurrentUser() u: ActorLike,
    @Req() req: Request,
  ) {
    return this.printing.failed(ctx(req), u, id, dto.error);
  }

  @Post('print-jobs/:id/retry')
  @HttpCode(200)
  @Permissions('pos:orders:read')
  retry(@Param('id') id: string, @CurrentUser() u: ActorLike, @Req() req: Request) {
    return this.printing.retry(ctx(req), u, id);
  }

  @Post('print-jobs/:id/again')
  @HttpCode(201)
  @Permissions('pos:orders:write')
  again(@Param('id') id: string, @CurrentUser() u: ActorLike, @Req() req: Request) {
    return keyed(this.writeGuard, req, 'print.again', { id }, () =>
      this.printing.again(ctx(req), u, id),
    );
  }
}
