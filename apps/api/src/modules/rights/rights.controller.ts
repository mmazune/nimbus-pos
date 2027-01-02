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
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { GrantsService } from './grants.service';
import { StandInsService } from './stand-ins.service';
import { RolesService } from './roles.service';
import { PeopleService } from './people.service';
import { MayService } from './may.service';
import { OpenTonightService } from './open-tonight.service';

export class GiveDto {
  @IsString() @IsNotEmpty() @MaxLength(120) key!: string;
  @IsOptional() @IsIn(['ADD', 'REMOVE']) effect?: 'ADD' | 'REMOVE';
  @IsOptional() @IsNumberString() limitAmount?: string;
  @IsOptional() @IsIn(['ACT', 'EVENING']) limitPer?: 'ACT' | 'EVENING';
  @IsOptional() @IsISO8601() fromAt?: string;
  @IsOptional() @IsISO8601() untilAt?: string;
  @IsOptional() @IsBoolean() noEnd?: boolean;
  @IsString() @IsNotEmpty() @MaxLength(500) why!: string;
  @IsOptional() @IsBoolean() mayPassOn?: boolean;
  @IsOptional() @IsBoolean() ownerAlone?: boolean;
  /** T16B part 1 (V3-104): the owner has read what a right over a wall opens. */
  @IsOptional() @IsBoolean() sure?: boolean;
}
export class WhyDto {
  @IsOptional() @IsString() @MaxLength(500) why?: string;
}
export class StandInDto {
  @IsString() coveredUserId!: string;
  @IsString() standInUserId!: string;
  @IsOptional() @IsISO8601() fromAt?: string;
  @IsISO8601() untilAt!: string;
  @IsString() @IsNotEmpty() @MaxLength(500) why!: string;
  @IsOptional() @IsArray() @ArrayMaxSize(400) @IsString({ each: true }) leftOut?: string[];
}
export class AnswerStandInDto {
  @IsBoolean() yes!: boolean;
}
export class NameDto {
  @IsString() @IsNotEmpty() @MaxLength(80) name!: string;
}
export class ChangeRoleDto {
  @IsOptional() @IsArray() @ArrayMaxSize(400) @IsString({ each: true }) add?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(400) @IsString({ each: true }) remove?: string[];
  @IsOptional() @IsString() @MaxLength(500) why?: string;
  /** T16B part 1 (V3-104): the owner has read what ticking a box over a wall opens. */
  @IsOptional() @IsBoolean() sure?: boolean;
}
export class AssignDto {
  @IsString() roleId!: string;
  @IsOptional() @IsBoolean() everyBranch?: boolean;
  @IsOptional() @IsISO8601() validFrom?: string;
  @IsOptional() @IsISO8601() validTo?: string;
  @IsOptional() @IsString() @MaxLength(500) why?: string;
}
export class StopDto {
  @IsIn(['STOP', 'LET_GO']) kind!: 'STOP' | 'LET_GO';
  @IsString() @IsNotEmpty() @MaxLength(500) why!: string;
}
/** T21A 0f: taking a stopped person back. */
export class TakeBackDto {
  @IsOptional() @IsString() @MaxLength(500) why?: string;
}
export class ClashDto {
  @IsArray() @ArrayMaxSize(400) @IsString({ each: true }) keys!: string[];
}

type Me = { id: string };
const ctxOf = (req: Request) => (req as any).branchContext;

/**
 * T19: rights handed down and who answers. Every route carries its key; the services check the
 * rules (levels, ceilings, walls, the second person) on top.
 */
@Controller('rights')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class RightsController {
  constructor(
    private readonly grants: GrantsService,
    private readonly standIns: StandInsService,
    private readonly roles: RolesService,
    private readonly people: PeopleService,
    private readonly mayI: MayService,
    private readonly tonight: OpenTonightService,
  ) {}

  /** Part 8: "May I?" for oneself. */
  @Get('may')
  @Permissions('pos:perm:may:ask')
  may(
    @Query('key') key: string,
    @Query('amount') amount: string | undefined,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.mayI.may(ctxOf(req), me.id, { key, amount });
  }

  /** Part 8: one's own rights, each with where it came from. */
  @Get('me')
  @Permissions('pos:perm:may:ask')
  mine(@CurrentUser() me: Me, @Req() req: Request) {
    return this.mayI.personRights(ctxOf(req), me.id, me.id);
  }

  /** Part 8: a person's rights (someone below). */
  @Get('people/:userId')
  @Permissions('pos:perm:rights:read')
  person(@Param('userId') userId: string, @CurrentUser() me: Me, @Req() req: Request) {
    return this.mayI.personRights(ctxOf(req), me.id, userId);
  }

  /** Part 8: the rights log. */
  @Get('log')
  @Permissions('pos:perm:may:ask')
  log(@Query('userId') userId: string | undefined, @CurrentUser() me: Me, @Req() req: Request) {
    return this.mayI.log(ctxOf(req), me.id, { userId });
  }

  /** Part 2: duties kept apart, named before the save (B-RGT-011). */
  @Post('people/:userId/clashes')
  @HttpCode(200)
  @Permissions('pos:perm:temporary:grant')
  clashes(@Param('userId') userId: string, @Body() dto: ClashDto, @Req() req: Request) {
    return this.grants.clashes(ctxOf(req), userId, dto.keys);
  }

  /** Parts 2 and 3: an extra or a removal, timed or not. */
  @Post('people/:userId/grants')
  @Permissions('pos:perm:temporary:grant')
  give(
    @Param('userId') userId: string,
    @Body() dto: GiveDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.grants.give(ctxOf(req), me.id, userId, dto);
  }

  @Post('grants/:id/take-back')
  @HttpCode(200)
  @Permissions('pos:perm:temporary:grant')
  takeBack(
    @Param('id') id: string,
    @Body() dto: WhyDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.grants.takeBack(ctxOf(req), me.id, id, dto.why ?? '');
  }

  /** Part 3: stand-ins. */
  @Get('stand-ins')
  @Permissions('pos:perm:rights:read')
  standInList(@Req() req: Request) {
    return this.standIns.list(ctxOf(req));
  }

  @Post('stand-ins')
  @Permissions('pos:perm:stand-in:set')
  setStandIn(@Body() dto: StandInDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.standIns.set(ctxOf(req), me.id, dto);
  }

  @Post('stand-ins/:id/answer')
  @HttpCode(200)
  @Permissions('pos:perm:may:ask')
  answerStandIn(
    @Param('id') id: string,
    @Body() dto: AnswerStandInDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.standIns.answer(ctxOf(req), me.id, id, dto.yes);
  }

  @Post('stand-ins/:id/end')
  @HttpCode(200)
  @Permissions('pos:perm:may:ask')
  endStandIn(
    @Param('id') id: string,
    @Body() dto: WhyDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.standIns.end(ctxOf(req), me.id, id, dto.why);
  }

  /** T16B part 1 (V3-104): every right, its kind, and who has it by role, person and stand-in. */
  @Get('page')
  @Permissions('pos:perm:rights:read')
  page(@Req() req: Request) {
    return this.roles.page(ctxOf(req));
  }

  /** Part 1: the roles the business owns. */
  @Get('roles')
  @Permissions('pos:perm:rights:read')
  roleList(@Req() req: Request) {
    return this.roles.list(ctxOf(req));
  }

  @Post('roles/:id/rename')
  @HttpCode(200)
  @Permissions('pos:perm:roles:manage')
  rename(
    @Param('id') id: string,
    @Body() dto: NameDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.roles.rename(ctxOf(req), me.id, id, dto.name);
  }

  @Post('roles/:id/change')
  @HttpCode(200)
  @Permissions('pos:perm:roles:manage')
  change(
    @Param('id') id: string,
    @Body() dto: ChangeRoleDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.roles.change(ctxOf(req), me.id, id, dto);
  }

  @Post('roles/:id/copy')
  @Permissions('pos:perm:roles:manage')
  copy(@Param('id') id: string, @Body() dto: NameDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.roles.copy(ctxOf(req), me.id, id, dto.name);
  }

  @Post('roles/:id/put-away')
  @HttpCode(200)
  @Permissions('pos:perm:roles:manage')
  putAway(@Param('id') id: string, @CurrentUser() me: Me, @Req() req: Request) {
    return this.roles.putAway(ctxOf(req), me.id, id);
  }

  @Post('people/:userId/roles')
  @Permissions('pos:perm:roles:assign')
  assign(
    @Param('userId') userId: string,
    @Body() dto: AssignDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.roles.assign(ctxOf(req), me.id, userId, dto);
  }

  @Post('user-roles/:id/end')
  @HttpCode(200)
  @Permissions('pos:perm:roles:assign')
  endRole(
    @Param('id') id: string,
    @Body() dto: WhyDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.people.endRole(ctxOf(req), me.id, id, dto.why ?? '');
  }

  /** Part 7: stopped or let go. */
  @Post('people/:userId/stop')
  @HttpCode(200)
  @Permissions('pos:people:stop')
  stop(
    @Param('userId') userId: string,
    @Body() dto: StopDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.people.stop(ctxOf(req), me.id, userId, dto);
  }

  /** T21A 0f: a stopped person taken back: the old roles, a new password and a new PIN. */
  @Post('people/:userId/take-back')
  @Permissions('pos:people:stop')
  takeBackPerson(
    @Param('userId') userId: string,
    @Body() dto: TakeBackDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.people.takeBack(ctxOf(req), me.id, userId, dto.why ?? '');
  }

  /** Part 9: what is open tonight. */
  @Get('open-tonight')
  @Permissions('pos:open-tonight:read')
  openTonight(@Req() req: Request) {
    return this.tonight.list(ctxOf(req));
  }
}
