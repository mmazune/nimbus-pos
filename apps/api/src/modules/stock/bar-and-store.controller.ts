import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { CrateMoveKind } from '@prisma/client';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { BarAndStoreService } from './bar-and-store.service';

const ctxOf = (req: Request) => (req as any).branchContext;
type Me = { id: string };
const MONEY = /^\d{1,12}(\.\d{1,2})?$/;
const AMOUNT = /^\d{1,9}(\.\d{1,3})?$/;

export class OpenBottleDto {
  @IsString() inventoryItemId!: string;
  @IsOptional() @IsString() stationId?: string;
  @IsOptional() @IsIn(['BOTTLE', 'KEG']) kind?: 'BOTTLE' | 'KEG';
  @IsOptional() @IsString() @MaxLength(200) words?: string;
}
export class LevelDto {
  @IsNumber() @Min(0) @Max(100) percent!: number;
}
export class EndBottleDto {
  @IsOptional() @IsBoolean() broken?: boolean;
  @IsOptional() @IsBoolean() openNext?: boolean;
  @IsOptional() @IsString() @MaxLength(200) words?: string;
}
export class SubstituteDto {
  @IsOptional() @IsString() orderItemId?: string;
  @IsString() orderedItemId!: string;
  @IsString() pouredItemId!: string;
  @IsString() @Matches(AMOUNT) amount!: string;
  @IsString() @MaxLength(10) unit!: string;
  @IsOptional() @IsString() stationId?: string;
  @IsOptional() @IsString() @MaxLength(200) words?: string;
}
export class CrateKindDto {
  @IsString() @MaxLength(120) supplierName!: string;
  @IsString() @MaxLength(120) name!: string;
  @IsInt() @Min(1) @Max(100) piecesInCrate!: number;
  @IsString() @Matches(MONEY) depositPerCrate!: string;
  @IsOptional() @IsString() @Matches(MONEY) depositPerPiece?: string;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) startsOn?: string;
}
export class CrateMoveDto {
  @IsString() crateKindId!: string;
  @IsIn(['CAME_FULL', 'EMPTIES_IN', 'WENT_BACK', 'LOST', 'COUNTED']) kind!: CrateMoveKind;
  @IsInt() @Min(0) crates!: number;
  @IsOptional() @IsInt() @Min(0) pieces?: number;
  @IsOptional() @IsString() @MaxLength(120) whoLostIt?: string;
  @IsOptional() @Matches(/^\d{4,12}$/) secondPin?: string;
  @IsOptional() @IsString() @MaxLength(200) words?: string;
  @IsOptional() @IsString() deliveryId?: string;
  @IsOptional() @IsString() @MaxLength(120) eventKey?: string;
}
export class MoveLineDto {
  @IsString() inventoryItemId!: string;
  @IsString() @Matches(AMOUNT) amount!: string;
  @IsString() @MaxLength(10) unit!: string;
  @IsOptional() @IsInt() @Min(0) pieces?: number;
}
export class SendDto {
  @IsString() fromStationId!: string;
  @IsString() toStationId!: string;
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => MoveLineDto)
  lines!: MoveLineDto[];
  @IsOptional() @IsString() @MaxLength(200) words?: string;
}
export class ReceiveDto {
  @IsOptional() @IsBoolean() refuse?: boolean;
  @IsOptional() @IsString() @MaxLength(200) words?: string;
}
export class GateDto {
  @IsString() @MaxLength(120) supplierName!: string;
  @IsString() @MaxLength(200) what!: string;
  @IsOptional() @IsString() inventoryItemId?: string;
  @IsOptional() @IsString() @Matches(AMOUNT) amount?: string;
  @IsOptional() @IsString() @MaxLength(10) unit?: string;
  @IsString() @MaxLength(300) why!: string;
  @IsString() photoDocumentId!: string;
  @IsOptional() @IsString() deliveryId?: string;
}
export class CountingDto {
  @IsOptional() @IsString() @MaxLength(120) supplierName?: string;
  @IsOptional() @IsString() storeId?: string;
  @IsOptional() @IsString() purchaseOrderId?: string;
  @IsArray() lines!: unknown[];
}
export class SaveCountingDto {
  @IsArray() lines!: unknown[];
}
export class RestDto {
  @IsIn(['TO_BUY', 'TOMORROW', 'NOT_NEEDED']) outcome!: 'TO_BUY' | 'TOMORROW' | 'NOT_NEEDED';
}

/** T16B part 5: bottles, crates, station-to-station moves, the gate, half-counted deliveries. */
@Controller()
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class BarAndStoreController {
  constructor(private readonly bs: BarAndStoreService) {}

  @Get('bar/bottles')
  @Permissions('pos:stock:read')
  bottles(@Query('stationId') stationId: string | undefined, @Req() req: Request) {
    return this.bs.bottles(ctxOf(req), stationId);
  }

  @Post('bar/bottles')
  @Permissions('pos:bar:bottles')
  open(@Body() b: OpenBottleDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.bs.openBottle(ctxOf(req), me, b);
  }

  @Patch('bar/bottles/:id/level')
  @Permissions('pos:bar:bottles')
  level(@Param('id') id: string, @Body() b: LevelDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.bs.bottleLevel(ctxOf(req), me, id, b.percent);
  }

  @Post('bar/bottles/:id/end')
  @Permissions('pos:bar:bottles')
  end(
    @Param('id') id: string,
    @Body() b: EndBottleDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.bs.endBottle(ctxOf(req), me, id, b);
  }

  @Post('bar/poured-instead')
  @Permissions('pos:bar:bottles')
  substitute(@Body() b: SubstituteDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.bs.substitute(ctxOf(req), me, b);
  }

  @Get('crates')
  @Permissions('pos:stock:read')
  crateBook(@Req() req: Request) {
    return this.bs.crateBook(ctxOf(req));
  }

  @Post('crates/kinds')
  @Permissions('pos:crates:write')
  crateKind(@Body() b: CrateKindDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.bs.crateKind(ctxOf(req), me, b);
  }

  @Post('crates/moves')
  @Permissions('pos:crates:write')
  crateMove(@Body() b: CrateMoveDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.bs.crateMove(ctxOf(req), me, b);
  }

  @Post('stock/station-moves')
  @Permissions('pos:stock:move')
  send(@Body() b: SendDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.bs.sendToStation(ctxOf(req), me, b);
  }

  @Post('stock/station-moves/:id/receive')
  @Permissions('pos:stock:move')
  receive(
    @Param('id') id: string,
    @Body() b: ReceiveDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.bs.receiveFromStation(ctxOf(req), me, id, b);
  }

  @Post('stores/gate-refusals')
  @Permissions('pos:delivery:gate')
  gate(@Body() b: GateDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.bs.refuseAtGate(ctxOf(req), me, b);
  }

  @Get('stores/deliveries/counting')
  @Permissions('pos:delivery:gate')
  counting(@Req() req: Request) {
    return this.bs.counting(ctxOf(req));
  }

  @Post('stores/deliveries/counting')
  @Permissions('pos:delivery:gate')
  startCounting(@Body() b: CountingDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.bs.startCounting(ctxOf(req), me, b);
  }

  @Patch('stores/deliveries/counting/:id')
  @Permissions('pos:delivery:gate')
  saveCounting(
    @Param('id') id: string,
    @Body() b: SaveCountingDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.bs.saveCounting(ctxOf(req), me, id, b);
  }

  @Post('stores/deliveries/:id/second-name')
  @Permissions('pos:approvals:answer')
  signUnordered(@Param('id') id: string, @CurrentUser() me: Me, @Req() req: Request) {
    return this.bs.signUnordered(ctxOf(req), me, id);
  }

  @Post('stores/requests/:id/withdraw')
  @Permissions('pos:store:request')
  withdraw(@Param('id') id: string, @CurrentUser() me: Me, @Req() req: Request) {
    return this.bs.withdrawRequest(ctxOf(req), me, id);
  }

  @Post('stores/requests/:id/rest')
  @Permissions('pos:store:issue')
  rest(@Param('id') id: string, @Body() b: RestDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.bs.restOfRequest(ctxOf(req), me, id, b.outcome);
  }
}
