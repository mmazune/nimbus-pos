import { Controller, Get, Post, Param, Query, Req, Res, UseGuards, Body } from '@nestjs/common';
import { Request, Response } from 'express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { BranchContextGuard } from '../../common/guards/branch-context.guard';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { ReportsService } from './reports.service';
import { CreateExportDto, ListReportsQueryDto } from './dto';

// K4 part 4: the 24 POST generators are gone (no screen called them; reports/K4_PART1_TABLE.md).
// Five of their questions moved to the report book (reports 25 to 29); the others were already
// answered there. Runs made before stay readable and exportable here.

@Controller('reports')
@UseGuards(JwtAuthGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  // ═══════════════════════════════════════════
  //  CATALOG (must be above parameterised routes)
  // ═══════════════════════════════════════════

  @Get('catalog')
  @UseGuards(PermissionGuard, BranchContextGuard)
  @Permissions('pos:reports:catalog:read')
  @RequireBranchContext()
  getReportCatalog() {
    return this.reports.getReportCatalog();
  }

  // ═══════════════════════════════════════════
  //  LIST / HISTORY / EXPORT
  // ═══════════════════════════════════════════

  @Get()
  @UseGuards(PermissionGuard, BranchContextGuard)
  @Permissions('pos:reports:history:read')
  @RequireBranchContext()
  async listReports(@Req() req: Request, @Query() query: ListReportsQueryDto) {
    const ctx = (req as any).branchContext;
    return this.reports.listReports(ctx.organizationId, ctx.branchId, query);
  }

  @Get(':id')
  @UseGuards(PermissionGuard, BranchContextGuard)
  @Permissions('pos:reports:history:read')
  @RequireBranchContext()
  async getReportById(@Req() req: Request, @Param('id') id: string) {
    const ctx = (req as any).branchContext;
    return this.reports.getReportById(ctx.organizationId, id);
  }

  @Post('export')
  @UseGuards(PermissionGuard, BranchContextGuard)
  @Permissions('pos:reports:exports:read')
  @RequireBranchContext()
  async createExport(@Req() req: Request, @Body() dto: CreateExportDto, @CurrentUser() user: any) {
    const ctx = (req as any).branchContext;
    return this.reports.createExport(
      ctx.organizationId,
      ctx.branchId,
      user.id,
      dto.reportRunId,
      dto.format,
    );
  }

  @Get('exports/:id/download')
  @UseGuards(PermissionGuard, BranchContextGuard)
  @Permissions('pos:reports:exports:download')
  @RequireBranchContext()
  async downloadExport(@Req() req: Request, @Param('id') id: string, @Res() res: Response) {
    const ctx = (req as any).branchContext;
    const file = await this.reports.getExportFilePath(ctx.organizationId, id);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
    res.sendFile(file.path);
  }
}
