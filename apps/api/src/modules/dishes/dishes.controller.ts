import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { DishesService } from './dishes.service';
import {
  AllergyDto,
  PriceDto,
  RestDto,
  RewriteDto,
  WeighDto,
  WordsDto,
  WriteDishDto,
  YesNoDto,
} from './dto';

const ctxOf = (req: Request) => (req as any).branchContext;
type Me = { id: string };

/**
 * T16B part 3 (V3-44): a dish's whole life by routes, each act behind the right of the person
 * whose act it is: the chef or bartender writes, the head chef looks, the store or office weighs,
 * the accountant or manager prices, the owner says yes to a move over 20 %, the manager accepts a
 * new cost on a dish that sells.
 */
@Controller('dishes')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class DishesController {
  constructor(private readonly dishes: DishesService) {}

  @Get('waiting')
  @Permissions('pos:menu:read')
  waiting(@Req() req: Request) {
    return this.dishes.waiting(ctxOf(req));
  }

  @Get('not-weighed')
  @Permissions('pos:dish:weigh')
  notWeighed(@Req() req: Request) {
    return this.dishes.notWeighed(ctxOf(req));
  }

  @Get(':id')
  @Permissions('pos:menu:read')
  read(@Param('id') id: string, @Req() req: Request) {
    return this.dishes.read(ctxOf(req), id);
  }

  @Post()
  @Permissions('pos:dish:write')
  write(@Body() b: WriteDishDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.dishes.write(ctxOf(req), me, b);
  }

  @Post(':id/ready')
  @Permissions('pos:dish:write')
  ready(@Param('id') id: string, @CurrentUser() me: Me, @Req() req: Request) {
    return this.dishes.ready(ctxOf(req), me, id);
  }

  @Post(':id/recipe')
  @Permissions('pos:dish:write')
  rewrite(
    @Param('id') id: string,
    @Body() b: RewriteDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.dishes.rewrite(ctxOf(req), me, id, b);
  }

  @Post(':id/allergies')
  @Permissions('pos:dish:write')
  allergy(
    @Param('id') id: string,
    @Body() b: AllergyDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.dishes.addAllergy(ctxOf(req), me, id, b);
  }

  @Post(':id/look')
  @Permissions('pos:dish:look')
  look(@Param('id') id: string, @Body() b: YesNoDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.dishes.look(ctxOf(req), me, id, b);
  }

  @Post(':id/weigh')
  @Permissions('pos:dish:weigh')
  weigh(@Param('id') id: string, @Body() b: WeighDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.dishes.weigh(ctxOf(req), me, id, b);
  }

  @Post(':id/prices')
  @Permissions('pos:menu:price')
  price(@Param('id') id: string, @Body() b: PriceDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.dishes.setPrice(ctxOf(req), me, id, b);
  }

  @Post('prices/:priceId/answer')
  @Permissions('pos:menu:price')
  answerPrice(
    @Param('priceId') id: string,
    @Body() b: YesNoDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.dishes.answerPrice(ctxOf(req), me, id, b);
  }

  @Post('prices/:priceId/take-back')
  @Permissions('pos:menu:price')
  takeBack(@Param('priceId') id: string, @CurrentUser() me: Me, @Req() req: Request) {
    return this.dishes.takeBackPrice(ctxOf(req), me, id);
  }

  @Post('recipes/:versionId/answer')
  @Permissions('pos:dish:accept-cost')
  answerCost(
    @Param('versionId') id: string,
    @Body() b: YesNoDto,
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.dishes.answerCost(ctxOf(req), me, id, b);
  }

  @Post(':id/rest')
  @Permissions('pos:dish:rest')
  rest(@Param('id') id: string, @Body() b: RestDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.dishes.rest(ctxOf(req), me, id, b);
  }

  @Post(':id/back')
  @Permissions('pos:dish:rest')
  back(@Param('id') id: string, @Body() b: WordsDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.dishes.back(ctxOf(req), me, id, b);
  }

  @Post(':id/retire')
  @Permissions('pos:dish:rest')
  retire(@Param('id') id: string, @Body() b: WordsDto, @CurrentUser() me: Me, @Req() req: Request) {
    return this.dishes.retire(ctxOf(req), me, id, b);
  }
}
