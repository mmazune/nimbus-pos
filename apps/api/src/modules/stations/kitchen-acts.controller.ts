import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { KitchenActsService } from './kitchen-acts.service';

const ctxOf = (req: Request) => (req as any).branchContext;
type Me = { id: string };

export class MinutesDto {
  @IsOptional() @IsInt() @Min(1) @Max(120) minutes?: number;
}
export class AnswerDto {
  @IsInt() @Min(0) @Max(240) minutes!: number;
}
export class WhyDto {
  @IsString() @MaxLength(200) why!: string;
}
export class FinishedDto {
  @IsOptional() @IsString() inventoryItemId?: string;
  @IsOptional() @IsString() menuItemId?: string;
  @IsOptional() @IsString() @MaxLength(200) why?: string;
}

/** T16B part 4: the acts on a ticket between the kitchen and the floor. */
@Controller('kds')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class KitchenActsController {
  constructor(private readonly acts: KitchenActsService) {}

  @Post('tickets/:id/lines/:lineId/up')
  @Permissions('pos:kds:write')
  up(
    @Param('id') id: string,
    @Param('lineId') lineId: string,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.acts.up(ctxOf(req), me, id, lineId);
  }

  @Post('tickets/:id/lines/:lineId/allergy-read')
  @Permissions('pos:kds:write')
  allergyRead(
    @Param('id') id: string,
    @Param('lineId') lineId: string,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.acts.allergyRead(ctxOf(req), me, id, lineId);
  }

  @Post('tickets/:id/how-long')
  @Permissions('pos:orders:write')
  ask(@Param('id') id: string, @CurrentUser() me: Me, @Req() req: Request) {
    return this.acts.ask(ctxOf(req), me, id);
  }

  @Post('questions/:id/answer')
  @Permissions('pos:kds:write')
  answer(
    @Param('id') id: string,
    @Body() b: AnswerDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.acts.answer(ctxOf(req), me, id, b.minutes);
  }

  @Post('tickets/:id/more')
  @Permissions('pos:kds:write')
  more(@Param('id') id: string, @Body() b: MinutesDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.acts.more(ctxOf(req), me, id, b.minutes ?? 10);
  }

  @Post('tickets/:id/first')
  @Permissions('pos:kds:first')
  first(@Param('id') id: string, @Body() b: WhyDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.acts.first(ctxOf(req), me, id, b.why);
  }

  @Post('finished')
  @Permissions('pos:menu:availability:write')
  finished(@Body() b: FinishedDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.acts.finished(ctxOf(req), me, b);
  }
}
