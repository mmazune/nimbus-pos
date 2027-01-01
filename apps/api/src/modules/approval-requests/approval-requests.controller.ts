import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import {
  IsIn,
  IsInt,
  IsNumberString,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { ApprovalRequestsService } from './approval-requests.service';

export class DecideApprovalDto {
  @IsIn(['APPROVE', 'DECLINE'])
  decision!: 'APPROVE' | 'DECLINE';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  /** T19 (RS48): the version of the ask this answer is for. */
  @IsOptional()
  @IsInt()
  version?: number;

  /** T19 (RS48): the amount this answer is for. */
  @IsOptional()
  @IsNumberString()
  amount?: string;
}

export class PinApprovalDto extends DecideApprovalDto {
  @IsString()
  @Length(4, 12)
  pin!: string;
}

export class AloneDto {
  @IsOptional()
  @IsInt()
  version?: number;
}

export class CheckAloneDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

type Me = { id: string; permissions?: string[] };

/**
 * Requests for approval. Anyone signed in may read their own (`?scope=mine`) and hand
 * their device to an approver (`/pin`); the service decides who may answer by level.
 */
@Controller('approval-requests')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class ApprovalRequestsController {
  constructor(private readonly approvals: ApprovalRequestsService) {}

  @Get()
  list(@Query('scope') scope: string, @CurrentUser() user: Me, @Req() req: Request) {
    const s = scope === 'mine' || scope === 'all' ? scope : 'waiting';
    return this.approvals.list(
      (req as any).branchContext,
      { id: user.id, permissions: user.permissions ?? [] },
      s,
    );
  }

  @Get(':id')
  get(@Param('id') id: string, @CurrentUser() user: Me, @Req() req: Request) {
    return this.approvals.get((req as any).branchContext, id, {
      id: user.id,
      permissions: user.permissions ?? [],
    });
  }

  @Post(':id/decide')
  @HttpCode(200)
  decide(
    @Param('id') id: string,
    @Body() dto: DecideApprovalDto,
    @CurrentUser() user: Me,
    @Req() req: Request,
  ) {
    return this.approvals.decide(
      (req as any).branchContext,
      { id: user.id, permissions: user.permissions ?? [] },
      id,
      dto.decision,
      dto.note,
      { version: dto.version, amount: dto.amount },
    );
  }

  @Post(':id/pin')
  @HttpCode(200)
  withPin(
    @Param('id') id: string,
    @Body() dto: PinApprovalDto,
    @CurrentUser() user: Me,
    @Req() req: Request,
  ) {
    return this.approvals.answerWithPin(
      (req as any).branchContext,
      { id: user.id },
      id,
      dto.pin,
      dto.decision,
      dto.note,
      { version: dto.version, amount: dto.amount },
    );
  }

  /** T19 part 5 (V3-62): nobody answered; the supervisor holding a till acts alone. */
  @Post(':id/act-alone')
  @HttpCode(200)
  @Permissions('pos:approvals:act-alone')
  actAlone(
    @Param('id') id: string,
    @Body() dto: AloneDto,
    @CurrentUser() user: Me,
    @Req() req: Request,
  ) {
    return this.approvals.actAlone((req as any).branchContext, user.id, id, {
      version: dto.version,
    });
  }

  /** T19 part 5: someone else checks an act done alone. */
  @Post(':id/check')
  @HttpCode(200)
  @Permissions('pos:approvals:check')
  check(
    @Param('id') id: string,
    @Body() dto: CheckAloneDto,
    @CurrentUser() user: Me,
    @Req() req: Request,
  ) {
    return this.approvals.checkAlone((req as any).branchContext, user.id, id, dto.note);
  }
}
