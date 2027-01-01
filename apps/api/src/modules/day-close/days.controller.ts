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
  IsBoolean,
  IsIn,
  IsNumberString,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { DaysService } from './days.service';
import { HandedInService } from './handed-in.service';
import { PastDaysService } from './past-days.service';
import { QuickSaleDto } from '../quick-sale/dto';

type Me = { id: string };
const ctx = (req: Request) => (req as any).branchContext;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export class CloseDto {
  @IsOptional()
  @IsIn(['BY_HAND', 'FORCED'])
  how?: 'BY_HAND' | 'FORCED';
  @IsOptional()
  @IsString()
  @Matches(/^\d{4,8}$/)
  secondPin?: string;
  @IsOptional()
  @IsString()
  @MaxLength(500)
  why?: string;
}
export class CloserDto {
  @IsString()
  userId!: string;
}
export class WhyDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  why?: string;
  @IsOptional()
  @IsString()
  @Matches(/^\d{4,8}$/)
  secondPin?: string;
}
export class SignDto {
  @IsOptional()
  @IsObject()
  ticks?: Record<string, unknown>;
}
export class ReadDto {
  @IsIn(['MTN', 'AIRTEL', 'CARD'])
  source!: string;
  @IsNumberString()
  amount!: string;
}
export class PastDto {
  @IsString()
  reasonCode!: string;
  @IsOptional()
  @IsString()
  @MaxLength(500)
  words?: string;
  @IsOptional()
  @IsString()
  deviceAt?: string;
  @IsOptional()
  @ValidateNested()
  @Type(() => QuickSaleDto)
  sale?: QuickSaleDto;
  @IsOptional()
  @IsString()
  subjectType?: string;
  @IsOptional()
  @IsNumberString()
  amount?: string;
  @IsOptional()
  @IsObject()
  payload?: Record<string, unknown>;
}
export class DecideDto {
  @IsBoolean()
  yes!: boolean;
  @IsOptional()
  @IsString()
  @MaxLength(500)
  words?: string;
}
export class HandInDto {
  @IsIn(['DC', 'SR', 'DR', 'IN'])
  form!: 'DC' | 'SR' | 'DR' | 'IN';
  @IsOptional()
  @Matches(DAY)
  day?: string;
  @IsOptional()
  @IsObject()
  answers?: Record<string, unknown>;
  @IsOptional()
  @IsObject()
  private?: Record<string, unknown>;
  @IsOptional()
  @IsString()
  previousId?: string;
  @IsOptional()
  @IsNumberString()
  counted?: string;
  @IsOptional()
  @IsString()
  @Matches(/^\d{4,8}$/)
  secondPin?: string;
}
export class WordsDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  words?: string;
}
export class BackDto {
  @IsString()
  @MinLength(2)
  @MaxLength(1000)
  question!: string;
  @IsOptional()
  @IsString()
  @Matches(/^\d{4,8}$/)
  secondPin?: string;
}
export class AnswerDto {
  @IsOptional()
  @IsObject()
  answers?: Record<string, unknown>;
  @IsOptional()
  @IsNumberString()
  counted?: string;
}
export class SendDto {
  @IsOptional()
  @IsObject()
  answers?: Record<string, unknown>;
}
export class CarryDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}

/**
 * T21A: the day's life (`/api/days`), what comes after its close, and the papers handed in
 * (`/api/handed-in`). The old `/api/day-close` routes call the same code (T21A-D12).
 */
@Controller()
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class DaysController {
  constructor(
    private readonly days: DaysService,
    private readonly papers: HandedInService,
    private readonly past: PastDaysService,
  ) {}

  @Get('days/month/:month')
  @Permissions('pos:reports:day:read')
  month(@Param('month') month: string, @Req() req: Request) {
    return this.days.month(ctx(req), month);
  }

  @Get('days')
  @Permissions('pos:open-tonight:read')
  now(@CurrentUser() u: Me, @Req() req: Request) {
    return this.days.state(ctx(req), u);
  }

  @Post('days/open')
  @Permissions('pos:day:open')
  open(@CurrentUser() u: Me, @Req() req: Request) {
    return this.days.openByHand(ctx(req), u);
  }

  @Get('days/:day')
  @Permissions('pos:open-tonight:read')
  state(@Param('day') day: string, @CurrentUser() u: Me, @Req() req: Request) {
    return this.days.state(ctx(req), u, day);
  }

  @Post('days/:day/closer')
  @HttpCode(200)
  @Permissions('pos:day:close')
  closer(
    @Param('day') day: string,
    @Body() b: CloserDto,
    @CurrentUser() u: Me,
    @Req() req: Request,
  ) {
    return this.days.nameCloser(ctx(req), u, day, b.userId);
  }

  @Post('days/:day/carry-all')
  @HttpCode(200)
  @Permissions('pos:orders:read')
  carryAll(
    @Param('day') day: string,
    @Body() b: CarryDto,
    @CurrentUser() u: Me,
    @Req() req: Request,
  ) {
    return this.days.carryAll(ctx(req), u, day, b.reason);
  }

  @Post('days/:day/close')
  @HttpCode(200)
  @Permissions('pos:day:close')
  close(@Param('day') day: string, @Body() b: CloseDto, @CurrentUser() u: Me, @Req() req: Request) {
    return this.days.close(ctx(req), u, day, b);
  }

  @Get('days/:day/report')
  @Permissions('pos:reports:day:read')
  report(@Param('day') day: string, @Req() req: Request) {
    return this.days.report(ctx(req), day);
  }

  @Post('days/:day/sign')
  @HttpCode(200)
  @Permissions('pos:day:report:sign')
  sign(@Param('day') day: string, @Body() b: SignDto, @CurrentUser() u: Me, @Req() req: Request) {
    return this.days.sign(ctx(req), u, day, b.ticks);
  }

  @Post('days/:day/reopen')
  @HttpCode(200)
  @Permissions('pos:day:reopen')
  reopen(@Param('day') day: string, @Body() b: WhyDto, @CurrentUser() u: Me, @Req() req: Request) {
    return this.days.reopen(ctx(req), u, day, b);
  }

  @Post('days/:day/reads')
  @Permissions('pos:day:reads:write')
  read(@Param('day') day: string, @Body() b: ReadDto, @CurrentUser() u: Me, @Req() req: Request) {
    return this.days.read(ctx(req), u, day, b.source, b.amount);
  }

  @Post('days/:day/late-entries')
  @Permissions('pos:orders:write')
  late(@Param('day') day: string, @Body() b: PastDto, @CurrentUser() u: Me, @Req() req: Request) {
    return this.past.enter(ctx(req), u, day, 'LATE', b);
  }

  @Post('days/:day/backdated')
  @Permissions('pos:period:backdate:stock')
  backdated(
    @Param('day') day: string,
    @Body() b: PastDto,
    @CurrentUser() u: Me,
    @Req() req: Request,
  ) {
    return this.past.enter(ctx(req), u, day, 'BACKDATED', b);
  }

  @Post('days/:day/adjustments')
  @Permissions('pos:period:closed-day:post')
  adjustment(
    @Param('day') day: string,
    @Body() b: PastDto,
    @CurrentUser() u: Me,
    @Req() req: Request,
  ) {
    return this.past.enter(ctx(req), u, day, 'ADJUSTMENT', b);
  }

  @Get('days/:day/entries')
  @Permissions('pos:reports:day:read')
  entries(@Param('day') day: string, @Req() req: Request) {
    return this.past.list(ctx(req), day);
  }

  @Post('days/entries/:id/decide')
  @HttpCode(200)
  @Permissions('pos:reports:day:read')
  decide(@Param('id') id: string, @Body() b: DecideDto, @CurrentUser() u: Me, @Req() req: Request) {
    return this.past.decide(ctx(req), u, id, b.yes, b.words);
  }

  // ── papers ──

  @Get('handed-in')
  @Permissions('pos:handin:read')
  list(
    @Query('day') day: string,
    @Query('form') form: string,
    @Query('state') state: string,
    @CurrentUser() u: Me,
    @Req() req: Request,
  ) {
    return this.papers.list(ctx(req), u, {
      day: day || undefined,
      form: form || undefined,
      state: state || undefined,
    });
  }

  @Post('handed-in')
  @Permissions('pos:handin:write')
  handIn(@Body() b: HandInDto, @CurrentUser() u: Me, @Req() req: Request) {
    return this.papers.handIn(ctx(req), u, b);
  }

  @Get('handed-in/:id')
  @Permissions('pos:handin:read')
  one(@Param('id') id: string, @CurrentUser() u: Me, @Req() req: Request) {
    return this.papers.one(ctx(req), u, id);
  }

  @Post('handed-in/:id/send')
  @HttpCode(200)
  @Permissions('pos:handin:write')
  send(@Param('id') id: string, @Body() b: SendDto, @CurrentUser() u: Me, @Req() req: Request) {
    return this.papers.send(ctx(req), u, id, b.answers ?? {});
  }

  @Post('handed-in/:id/accept')
  @HttpCode(200)
  @Permissions('pos:handin:check')
  accept(@Param('id') id: string, @Body() b: WordsDto, @CurrentUser() u: Me, @Req() req: Request) {
    return this.papers.accept(ctx(req), u, id, b.words);
  }

  @Post('handed-in/:id/send-back')
  @HttpCode(200)
  @Permissions('pos:handin:check')
  back(@Param('id') id: string, @Body() b: BackDto, @CurrentUser() u: Me, @Req() req: Request) {
    return this.papers.sendBack(ctx(req), u, id, b.question, b.secondPin);
  }

  @Post('handed-in/:id/answer')
  @HttpCode(200)
  @Permissions('pos:handin:write')
  answer(@Param('id') id: string, @Body() b: AnswerDto, @CurrentUser() u: Me, @Req() req: Request) {
    return this.papers.answer(ctx(req), u, id, b);
  }

  @Post('handed-in/:id/settle')
  @HttpCode(200)
  @Permissions('pos:handin:read')
  settle(@Param('id') id: string, @Body() b: WordsDto, @CurrentUser() u: Me, @Req() req: Request) {
    return this.papers.settle(ctx(req), u, id, b.words ?? '');
  }
}
