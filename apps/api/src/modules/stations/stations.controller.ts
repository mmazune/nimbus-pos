import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { StationsService } from './stations.service';
import { CloseTonightDto, FoodClosedDto, LastOrdersDto, ListStationsDto, StationDto } from './dto';

const ctxOf = (req: Request) => (req as any).branchContext;

/**
 * T16B part 2 (V3-51): the stations of a branch as records. Reading needs the kitchen screen's
 * key; setting one up is the manager's; tonight's acts (close, open, food off, last orders) are the
 * supervisor's and the heads' too.
 */
@Controller('stations')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class StationsController {
  constructor(private readonly stations: StationsService) {}

  @Get()
  @Permissions('pos:kds:read')
  list(@Query() q: ListStationsDto, @Req() req: Request) {
    return this.stations.list(ctxOf(req), { all: q.all === 'true' });
  }

  @Get(':id')
  @Permissions('pos:kds:read')
  one(@Param('id') id: string, @Req() req: Request) {
    return this.stations.one(ctxOf(req), id);
  }

  @Get(':id/tickets')
  @Permissions('pos:kds:read')
  lane(@Param('id') id: string, @Req() req: Request) {
    return this.stations.lane(ctxOf(req), id);
  }

  @Get(':id/to-make')
  @Permissions('pos:kds:read')
  toMake(@Param('id') id: string, @Req() req: Request) {
    return this.stations.toMake(ctxOf(req), id);
  }

  @Post()
  @Permissions('pos:station:setup')
  create(@Body() b: StationDto, @CurrentUser() me: { id: string }, @Req() req: Request) {
    return this.stations.create(ctxOf(req), me, b);
  }

  @Patch(':id')
  @Permissions('pos:station:setup')
  change(
    @Param('id') id: string,
    @Body() b: StationDto,
    @CurrentUser() me: { id: string },
    @Req() req: Request,
  ) {
    return this.stations.change(ctxOf(req), me, id, b);
  }

  @Post(':id/put-away')
  @Permissions('pos:station:setup')
  putAway(@Param('id') id: string, @CurrentUser() me: { id: string }, @Req() req: Request) {
    return this.stations.putAway(ctxOf(req), me, id);
  }

  @Post(':id/close')
  @Permissions('pos:station:tonight')
  close(
    @Param('id') id: string,
    @Body() b: CloseTonightDto,
    @CurrentUser() me: { id: string },
    @Req() req: Request,
  ) {
    return this.stations.closeTonight(ctxOf(req), me, id, b);
  }

  @Post(':id/open')
  @Permissions('pos:station:tonight')
  open(@Param('id') id: string, @CurrentUser() me: { id: string }, @Req() req: Request) {
    return this.stations.openTonight(ctxOf(req), me, id);
  }

  @Post(':id/food-closed')
  @Permissions('pos:station:tonight')
  foodClosed(
    @Param('id') id: string,
    @Body() b: FoodClosedDto,
    @CurrentUser() me: { id: string },
    @Req() req: Request,
  ) {
    return this.stations.foodClosed(ctxOf(req), me, id, b.closed);
  }

  @Post(':id/last-orders')
  @Permissions('pos:station:tonight')
  lastOrders(
    @Param('id') id: string,
    @Body() b: LastOrdersDto,
    @CurrentUser() me: { id: string },
    @Req() req: Request,
  ) {
    return this.stations.lastOrders(ctxOf(req), me, id, b.minutes);
  }
}
