import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DishState, Prisma, WeightWord } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { clock } from '../../common/clock';
import { dayNow } from '../../common/day/day-here';
import { rightsHere } from '../../common/auth/rights-here';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { unitInfo } from '../stock/units';

type Ctx = { organizationId: string; branchId: string };
type Me = { id: string };
type Tx = Prisma.TransactionClient;
type Db = PrismaService | Tx;

export interface RecipeLineInput {
  inventoryItemId: string;
  amount: string | number;
  unit: string;
  weightWord?: WeightWord;
  yieldPercent?: string | number | null;
  note?: string | null;
}

export interface DishInput {
  name?: string;
  kitchenName?: string | null;
  categoryId?: string;
  stationId?: string | null;
  usualMinutes?: number | null;
  sellHours?: { days?: number[]; from?: string; to?: string } | null;
  photoDocumentId?: string | null;
  isAlcohol?: boolean;
  itemType?: 'FOOD' | 'DRINK';
  choices?: unknown;
  allergensAdded?: string[];
  recipe?: RecipeLineInput[];
  words?: string | null;
}

/** V3-44: how far a price may move before the owner says yes. */
export const OWNER_MOVE_PERCENT = 20;
/** T16B part 3: a dish photo is a JPEG, PNG or WebP of at most 400 KB, judged by its first bytes. */
export const PHOTO_MAX_BYTES = 400 * 1024;
const UPLOADS_BASE = path.resolve(process.cwd(), 'uploads');

export function photoKind(head: Buffer): 'JPEG' | 'PNG' | 'WEBP' | null {
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'JPEG';
  if (
    head.length >= 8 &&
    head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  )
    return 'PNG';
  if (
    head.length >= 12 &&
    head.subarray(0, 4).toString('latin1') === 'RIFF' &&
    head.subarray(8, 12).toString('latin1') === 'WEBP'
  )
    return 'WEBP';
  return null;
}

/**
 * The amount that leaves the shelf (as bought), in base units. Said cleaned, cooked or on the
 * plate, it is divided by its yield (60 % of a fish is left once cleaned): 810 g cleaned at 60 %
 * is 1,350 g as bought. Rounded half up to a whole base unit.
 */
export function asBoughtBase(
  amount: string | number,
  unit: string,
  word: WeightWord,
  yieldPercent: string | number | null | undefined,
  kind: string | null,
) {
  const u = unitInfo(unit);
  if (!u)
    throw new BadRequestException({ code: 'UNIT_UNKNOWN', message: `Unknown unit "${unit}"` });
  if (kind && u.kind !== kind)
    throw new BadRequestException({
      code: 'UNIT_KIND_MISMATCH',
      message: `"${unit}" is ${u.kind.toLowerCase()}; this item is counted by ${kind.toLowerCase()}`,
    });
  let base = new Decimal(amount).mul(u.perBase);
  if (base.lte(0))
    throw new BadRequestException({ code: 'AMOUNT', message: 'An amount is above nothing' });
  if (word !== 'AS_BOUGHT') {
    if (yieldPercent == null)
      throw new BadRequestException({
        code: 'YIELD',
        message: `An amount said ${word.toLowerCase().replace(/_/g, ' ')} needs how much is left of what was bought`,
      });
    const y = new Decimal(yieldPercent);
    if (y.lte(0) || y.gt(100))
      throw new BadRequestException({
        code: 'YIELD',
        message: 'What is left is above 0 and at most 100 %',
      });
    base = base.mul(100).div(y);
  }
  return base.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
}

/**
 * T16B part 3 (V3-44): a dish's life. Being written (by the chef or the bartender), the head chef
 * looks (only where the branch has one), to weigh (the store or the office weighs one plate), waits
 * for a price (the accountant or the manager), on the menu, resting until a day, retired. Every
 * step says who, when, and their words. A recipe is never overwritten; a price starts on a day.
 */
@Injectable()
export class DishesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly alerts: StaffAlertsService,
  ) {}

  // ── reading ──

  async one(ctx: Ctx, id: string, db: Db = this.prisma) {
    const d = await db.menuItem.findFirst({ where: { id, branchId: ctx.branchId } });
    if (!d) throw new NotFoundException('No such dish here');
    return d;
  }

  /** The dish with its life, its live and waiting versions, its prices, its allergies and cost. */
  async read(ctx: Ctx, id: string) {
    const d = await this.one(ctx, id);
    const [moves, versions, prices, weighings] = await Promise.all([
      this.prisma.dishStateMove.findMany({ where: { menuItemId: id }, orderBy: { at: 'asc' } }),
      this.prisma.recipeVersion.findMany({
        where: { menuItemId: id },
        orderBy: { versionNo: 'asc' },
        include: { lines: true },
      }),
      this.prisma.menuItemPrice.findMany({
        where: { menuItemId: id },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.recipeWeighing.findMany({ where: { menuItemId: id }, orderBy: { at: 'asc' } }),
    ]);
    const live = versions.find((v) => v.state === 'LIVE') ?? null;
    // Until a version is live, the cost is the newest version's (what it would cost on the shelf).
    const costed = live ?? versions[versions.length - 1] ?? null;
    const cost = costed ? await this.costOf(this.prisma, costed.lines) : null;
    return {
      id: d.id,
      name: d.name,
      kitchenName: d.kitchenName,
      state: d.dishState,
      since: d.stateSince,
      onTheMenu: d.isActive,
      price: d.price.toFixed(2),
      weighed: !!d.weighedAt,
      usualMinutes: d.usualMinutes,
      sellHours: d.sellHours,
      restsUntil: d.restsUntil,
      stationId: d.stationId,
      photoDocumentId: d.photoDocumentId,
      allergies: await this.allergiesOf(
        this.prisma,
        d,
        (live ?? versions[versions.length - 1])?.lines ?? [],
      ),
      cost:
        cost === null
          ? { known: false, words: 'Cost not known: no recipe yet' }
          : { known: true, amount: cost.toFixed(2) },
      life: moves.map((m) => ({
        from: m.fromState,
        to: m.toState,
        byId: m.byId,
        at: m.at,
        words: m.words,
        version: m.versionNo,
      })),
      versions: versions.map((v) => ({
        id: v.id,
        no: v.versionNo,
        kind: v.kind,
        state: v.state,
        writtenById: v.writtenById,
        words: v.words,
        sentBackWhy: v.sentBackWhy,
        costBefore: v.costBefore?.toFixed(2) ?? null,
        costThen: v.costThen?.toFixed(2) ?? null,
        lines: v.lines.map((l) => ({
          inventoryItemId: l.inventoryItemId,
          amount: l.amount.toString(),
          unit: l.unit,
          said: l.weightWord,
          yieldPercent: l.yieldPercent?.toString() ?? null,
          asBoughtBase: l.amountBase,
        })),
      })),
      prices: prices.map((p) => this.priceShape(p)),
      weighings: weighings.map((w) => ({
        byId: w.weighedById,
        at: w.at,
        parts: w.parts,
        offByPercent: w.offByPercent?.toString() ?? null,
        words: w.words,
      })),
    };
  }

  /** The dishes on the menu before T16B that nobody has weighed yet (priced, not weighed). */
  async notWeighed(ctx: Ctx) {
    const rows = await this.prisma.menuItem.findMany({
      where: { branchId: ctx.branchId, weighedAt: null, dishState: 'ON_THE_MENU' },
      select: { id: true, name: true, price: true },
      orderBy: { name: 'asc' },
    });
    return {
      count: rows.length,
      words: 'Priced, not weighed',
      dishes: rows.map((r) => ({ ...r, price: r.price.toFixed(2) })),
    };
  }

  /** What is waiting for whom: to look, to weigh, to price, prices for the owner, costs for the manager. */
  async waiting(ctx: Ctx) {
    const [states, prices, costs] = await Promise.all([
      this.prisma.menuItem.findMany({
        where: {
          branchId: ctx.branchId,
          dishState: { in: ['BEING_WRITTEN', 'HEAD_CHEF_LOOKS', 'TO_WEIGH', 'WAITS_FOR_A_PRICE'] },
        },
        select: { id: true, name: true, dishState: true, stateSince: true },
      }),
      this.prisma.menuItemPrice.findMany({
        where: { branchId: ctx.branchId, state: 'WAITS_FOR_YES' },
      }),
      this.prisma.recipeVersion.findMany({
        where: { branchId: ctx.branchId, state: 'WAITS_FOR_MANAGER' },
      }),
    ]);
    return {
      dishes: states,
      pricesForTheOwner: prices.map((p) => this.priceShape(p)),
      costsForTheManager: costs.map((v) => ({
        id: v.id,
        menuItemId: v.menuItemId,
        no: v.versionNo,
        costBefore: v.costBefore?.toFixed(2) ?? null,
        costThen: v.costThen?.toFixed(2) ?? null,
      })),
    };
  }

  // ── writing ──

  async write(ctx: Ctx, me: Me, b: DishInput) {
    const name = b.name?.trim();
    if (!name) throw new BadRequestException({ code: 'NAME', message: 'A dish has a name' });
    if (!b.categoryId)
      throw new BadRequestException({ code: 'CATEGORY', message: 'A dish sits in a category' });
    const cat = await this.prisma.category.findFirst({
      where: { id: b.categoryId, branchId: ctx.branchId },
    });
    if (!cat) throw new BadRequestException({ code: 'CATEGORY', message: 'No such category here' });
    const station = b.stationId ? await this.stationHere(ctx, b.stationId) : null;
    if (b.photoDocumentId) await this.checkPhoto(ctx, b.photoDocumentId);
    this.checkHours(b.sellHours);
    const lines = b.recipe?.length ? await this.linesOf(ctx, b.recipe) : [];
    const now = clock.now();
    const dish = await this.prisma.$transaction(async (tx) => {
      const d = await tx.menuItem.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          categoryId: cat.id,
          name,
          // V3-44 (T16B-D3b): no price until one is set; the dish is not on the menu till then.
          price: 0,
          isActive: false,
          itemType: b.itemType ?? (station?.kind === 'DRINKS' ? 'DRINK' : 'FOOD'),
          station: station?.prepStation ?? (b.itemType === 'DRINK' ? 'BAR' : 'KITCHEN'),
          stationId: station?.id ?? null,
          dishState: 'BEING_WRITTEN',
          stateSince: now,
          writtenById: me.id,
          kitchenName: b.kitchenName?.trim() || null,
          photoDocumentId: b.photoDocumentId ?? null,
          usualMinutes: b.usualMinutes ?? null,
          sellHours: (b.sellHours ?? undefined) as Prisma.InputJsonValue | undefined,
          isAlcohol: !!b.isAlcohol,
          allergensAdded: this.cleanAllergens(b.allergensAdded),
          metadata: b.choices ? ({ choices: b.choices } as Prisma.InputJsonValue) : undefined,
        } as Prisma.MenuItemUncheckedCreateInput,
      });
      await this.move(
        tx,
        ctx,
        d.id,
        null,
        'BEING_WRITTEN',
        me.id,
        b.words ?? null,
        lines.length ? 1 : null,
      );
      if (lines.length)
        await this.newVersion(
          tx,
          ctx,
          d.id,
          1,
          me.id,
          'FROM_NOW_ON',
          'WRITTEN',
          lines,
          b.words ?? null,
        );
      return d;
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'DISH_WRITTEN',
      entityType: 'MenuItem',
      entityId: dish.id,
      metadata: { branchId: ctx.branchId, name },
    });
    return this.read(ctx, dish.id);
  }

  /** The writer says the dish is ready: to the head chef where there is one, else to be weighed. */
  async ready(ctx: Ctx, me: Me, id: string) {
    const d = await this.one(ctx, id);
    if (d.dishState !== 'BEING_WRITTEN')
      throw new ConflictException({
        code: 'STATE',
        message: `The dish is ${this.words(d.dishState)}`,
      });
    const v = await this.prisma.recipeVersion.findFirst({
      where: { menuItemId: id },
      orderBy: { versionNo: 'desc' },
    });
    const head = await this.headHere(ctx, d.itemType === 'DRINK' ? 'HEAD_BARTENDER' : 'HEAD_CHEF');
    const to: DishState = head ? 'HEAD_CHEF_LOOKS' : 'TO_WEIGH';
    await this.prisma.$transaction(async (tx) => {
      await this.setState(tx, ctx, d, to, me.id, null, v?.versionNo ?? null);
      if (v)
        await tx.recipeVersion.update({
          where: { id: v.id },
          data: { state: head ? 'WITH_HEAD_CHEF' : 'WRITTEN' },
        });
    });
    await this.tell(
      ctx,
      head ? 'DISH_TO_LOOK' : 'DISH_TO_WEIGH',
      d,
      head ? `${d.name} waits for the head chef` : `${d.name} waits to be weighed`,
    );
    return this.read(ctx, id);
  }

  /** The head chef says yes, or sends it back with the reason, said once. */
  async look(ctx: Ctx, me: Me, id: string, b: { yes: boolean; why?: string }) {
    const d = await this.one(ctx, id);
    if (d.dishState !== 'HEAD_CHEF_LOOKS')
      throw new ConflictException({
        code: 'STATE',
        message: `The dish is ${this.words(d.dishState)}`,
      });
    if (d.writtenById === me.id)
      throw new ForbiddenException({
        code: 'OWN_DISH',
        message: 'The head chef looks at a dish somebody else wrote',
      });
    const v = await this.prisma.recipeVersion.findFirst({
      where: { menuItemId: id },
      orderBy: { versionNo: 'desc' },
    });
    const now = clock.now();
    if (!b.yes) {
      const why = b.why?.trim();
      if (!why) throw new BadRequestException({ code: 'WHY', message: 'Say why it goes back' });
      await this.prisma.$transaction(async (tx) => {
        await this.setState(tx, ctx, d, 'BEING_WRITTEN', me.id, why, v?.versionNo ?? null);
        await tx.menuItem.update({ where: { id }, data: { sentBackOnce: true } });
        if (v)
          await tx.recipeVersion.update({
            where: { id: v.id },
            data: { state: 'SENT_BACK', sentBackWhy: why, sentBackById: me.id, sentBackAt: now },
          });
      });
      await this.alerts.clear(
        this.prisma as unknown as Tx,
        ctx,
        'DISH_TO_LOOK' as any,
        'MenuItem',
        id,
      );
      await this.tell(ctx, 'DISH_SENT_BACK', d, `${d.name} came back: ${why}`, {
        why,
        writtenById: d.writtenById,
      });
      return this.read(ctx, id);
    }
    await this.prisma.$transaction(async (tx) => {
      await this.setState(
        tx,
        ctx,
        d,
        'TO_WEIGH',
        me.id,
        b.why?.trim() || null,
        v?.versionNo ?? null,
      );
      if (v)
        await tx.recipeVersion.update({
          where: { id: v.id },
          data: { state: 'WRITTEN', headChefById: me.id, headChefAt: now },
        });
    });
    await this.alerts.clear(
      this.prisma as unknown as Tx,
      ctx,
      'DISH_TO_LOOK' as any,
      'MenuItem',
      id,
    );
    await this.tell(ctx, 'DISH_TO_WEIGH', d, `${d.name} waits to be weighed`);
    return this.read(ctx, id);
  }

  /** The store or the office weighs one plate, once, before the first price. */
  async weigh(
    ctx: Ctx,
    me: Me,
    id: string,
    b: { parts: { inventoryItemId: string; grams: number }[]; words?: string },
  ) {
    const d = await this.one(ctx, id);
    // First weighing moves the dish on; a dish that sells (or an imported one) is weighed again in place.
    const imported = d.dishState === 'ON_THE_MENU' || d.dishState === 'RESTING';
    if (d.dishState !== 'TO_WEIGH' && !imported)
      throw new ConflictException({
        code: 'STATE',
        message: `The dish is ${this.words(d.dishState)}`,
      });
    if (!b.parts?.length)
      throw new BadRequestException({ code: 'PARTS', message: 'Say what each part weighed' });
    if (d.writtenById === me.id)
      throw new ForbiddenException({
        code: 'OWN_DISH',
        message: 'Somebody other than its writer weighs a dish',
      });
    const v = await this.prisma.recipeVersion.findFirst({
      where: { menuItemId: id, state: { in: ['WRITTEN', 'LIVE', 'WITH_HEAD_CHEF'] } },
      orderBy: { versionNo: 'desc' },
      include: { lines: true },
    });
    // How far the plate is from the recipe, as a percentage of what the recipe says goes on it.
    let off: Decimal | null = null;
    if (v?.lines.length) {
      const want = v.lines.reduce((s, l) => s + l.amountBase, 0);
      const got = b.parts.reduce((s, p) => s + Number(p.grams), 0);
      if (want > 0) off = new Decimal(got - want).mul(100).div(want).toDecimalPlaces(2);
    }
    const now = clock.now();
    await this.prisma.$transaction(async (tx) => {
      await tx.recipeWeighing.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          menuItemId: id,
          versionId: v?.id ?? '',
          weighedById: me.id,
          parts: b.parts as unknown as Prisma.InputJsonValue,
          offByPercent: off,
          words: b.words?.trim() || null,
          at: now,
        },
      });
      await tx.menuItem.update({ where: { id }, data: { weighedAt: now, weighedById: me.id } });
      if (!imported)
        await this.setState(
          tx,
          ctx,
          d,
          'WAITS_FOR_A_PRICE',
          me.id,
          b.words ?? null,
          v?.versionNo ?? null,
        );
    });
    await this.alerts.clear(
      this.prisma as unknown as Tx,
      ctx,
      'DISH_TO_WEIGH' as any,
      'MenuItem',
      id,
    );
    if (!imported) await this.tell(ctx, 'DISH_TO_PRICE', d, `${d.name} waits for a price`);
    return this.read(ctx, id);
  }

  /** A new version of the recipe; never an overwrite. On a dish that sells it goes to the manager. */
  async rewrite(
    ctx: Ctx,
    me: Me,
    id: string,
    b: { lines: RecipeLineInput[]; kind?: 'FROM_NOW_ON' | 'CORRECTION'; words?: string },
  ) {
    const d = await this.one(ctx, id);
    if (d.dishState === 'RETIRED')
      throw new ConflictException({ code: 'RETIRED', message: 'A retired dish is not rewritten' });
    const lines = await this.linesOf(ctx, b.lines ?? []);
    if (!lines.length)
      throw new BadRequestException({ code: 'LINES', message: 'A recipe has at least one line' });
    const last = await this.prisma.recipeVersion.findFirst({
      where: { menuItemId: id },
      orderBy: { versionNo: 'desc' },
    });
    const live = await this.prisma.recipeVersion.findFirst({
      where: { menuItemId: id, state: 'LIVE' },
      include: { lines: true },
    });
    const no = (last?.versionNo ?? 0) + 1;
    const sells = d.dishState === 'ON_THE_MENU' || d.dishState === 'RESTING';
    const costBefore = live ? await this.costOf(this.prisma, live.lines) : null;
    const costThen = await this.costOf(this.prisma, lines);
    const v = await this.prisma.$transaction(async (tx) => {
      // A version sent back keeps its state and its reason: the record is never written over.
      if (
        last &&
        ['WRITTEN', 'WITH_HEAD_CHEF', 'WAITS_FOR_MANAGER'].includes(last.state) &&
        last.id !== live?.id
      )
        await tx.recipeVersion.update({ where: { id: last.id }, data: { state: 'REPLACED' } });
      return this.newVersion(
        tx,
        ctx,
        id,
        no,
        me.id,
        b.kind ?? 'FROM_NOW_ON',
        sells ? 'WAITS_FOR_MANAGER' : 'WRITTEN',
        lines,
        b.words ?? null,
        costBefore,
        costThen,
      );
    });
    if (sells) {
      await this.tell(
        ctx,
        'RECIPE_COST_CHANGED',
        d,
        `${d.name}: the recipe changed; cost ${costBefore?.toFixed(2) ?? 'not known'} to ${costThen?.toFixed(2) ?? 'not known'}`,
        {
          versionId: v.id,
          costBefore: costBefore?.toFixed(2) ?? null,
          costThen: costThen?.toFixed(2) ?? null,
        },
      );
    }
    await this.audit.log({
      actorUserId: me.id,
      action: 'RECIPE_VERSION_WRITTEN',
      entityType: 'MenuItem',
      entityId: id,
      metadata: { branchId: ctx.branchId, versionNo: no, sells },
    });
    return this.read(ctx, id);
  }

  /** The manager accepts the new cost (it goes live; the old version stays) or refuses it. */
  async answerCost(ctx: Ctx, me: Me, versionId: string, b: { yes: boolean; why?: string }) {
    const v = await this.prisma.recipeVersion.findFirst({
      where: { id: versionId, branchId: ctx.branchId },
      include: { lines: true },
    });
    if (!v) throw new NotFoundException('No such recipe version here');
    if (v.state !== 'WAITS_FOR_MANAGER')
      throw new ConflictException({ code: 'STATE', message: 'Nothing waits on this version' });
    if (v.writtenById === me.id)
      throw new ForbiddenException({
        code: 'OWN_YES',
        message: 'Somebody else accepts the cost of what you wrote',
      });
    const now = clock.now();
    const d = await this.one(ctx, v.menuItemId);
    await this.prisma.$transaction(async (tx) => {
      if (b.yes) await this.goLive(tx, ctx, d.id, v);
      await tx.recipeVersion.update({
        where: { id: v.id },
        data: {
          state: b.yes ? 'LIVE' : 'REFUSED',
          answeredById: me.id,
          answeredAt: now,
          liveAt: b.yes ? now : null,
          words: b.why?.trim() || v.words,
        },
      });
    });
    await this.alerts.clear(
      this.prisma as unknown as Tx,
      ctx,
      'RECIPE_COST_CHANGED' as any,
      'MenuItem',
      d.id,
    );
    return this.read(ctx, d.id);
  }

  // ── prices ──

  /**
   * A price from a business day, for the table, takeaway or an app, for the dish, a serving or an
   * extra. The price before stays. A move of more than 20 % waits for the owner (the owner's own
   * does not). A price from today is live at once; a later day's starts at the close of the day
   * before (T16B-D23). A one-night price is the manager's, for tonight only.
   */
  async setPrice(
    ctx: Ctx,
    me: Me,
    id: string,
    b: {
      amount: string;
      channel?: string;
      servingId?: string;
      optionId?: string;
      fromDay?: string;
      tonight?: boolean;
      words?: string;
    },
  ) {
    const d = await this.one(ctx, id);
    if (d.dishState === 'RETIRED')
      throw new ConflictException({ code: 'RETIRED', message: 'A retired dish takes no price' });
    if (['BEING_WRITTEN', 'HEAD_CHEF_LOOKS', 'TO_WEIGH'].includes(d.dishState))
      throw new ConflictException({
        code: 'NOT_WEIGHED',
        message: `The dish is ${this.words(d.dishState)}: it is weighed before its first price`,
      });
    const amount = new Decimal(b.amount);
    if (!amount.isFinite() || amount.lte(0) || amount.decimalPlaces() > 2)
      throw new BadRequestException({
        code: 'AMOUNT',
        message: 'A price is above nothing, in shillings',
      });
    const channel = (b.channel ?? 'TABLE').toUpperCase();
    if (!/^(TABLE|TAKEAWAY|APP:[A-Z0-9_ -]{1,30})$/.test(channel))
      throw new BadRequestException({
        code: 'CHANNEL',
        message: 'A price is for the table, takeaway or an app',
      });
    if (
      b.servingId &&
      !(await this.prisma.menuItemServing.findFirst({ where: { id: b.servingId, menuItemId: id } }))
    )
      throw new BadRequestException({ code: 'SERVING', message: 'No such serving on this dish' });
    const today = await dayNow(this.prisma, ctx);
    const mine = await rightsHere(this.prisma as any, me.id, ctx);
    const keys = mine.permissions;
    // T16B-D25: the owner's yes is hers by her role (R14 gives the manager every key but pay).
    const owner = mine.jobRoles.includes('OWNER');
    if (b.tonight && !keys.includes('pos:menu:price:tonight'))
      throw new ForbiddenException({
        code: 'MAY_NOT',
        message: 'A price for one night is the manager’s',
      });
    const from = b.tonight ? today : (b.fromDay ?? today);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from))
      throw new BadRequestException({ code: 'DAY', message: 'A price starts on a business day' });
    if (from < today)
      throw new BadRequestException({
        code: 'PAST',
        message: 'A price starts today or later; the past keeps its prices',
      });
    const before = await this.prisma.menuItemPrice.findFirst({
      where: {
        menuItemId: id,
        channel,
        servingId: b.servingId ?? null,
        optionId: b.optionId ?? null,
        kind: 'NORMAL',
        state: 'LIVE',
      },
    });
    const was =
      before?.amount ??
      (channel === 'TABLE' && !b.servingId && !b.optionId && d.price.gt(0) ? d.price : null);
    const movePercent =
      was && was.gt(0) ? amount.sub(was).mul(100).div(was).toDecimalPlaces(2) : null;
    // A one-night price is the manager's own act and never waits for the owner (T16B-D29).
    const waits =
      !owner && !b.tonight && movePercent !== null && movePercent.abs().gt(OWNER_MOVE_PERCENT);
    const live = await this.prisma.recipeVersion.findFirst({
      where: { menuItemId: id, state: 'LIVE' },
      include: { lines: true },
    });
    const cost = live ? await this.costOf(this.prisma, live.lines) : null;
    const row = await this.prisma.$transaction(async (tx) => {
      const p = await tx.menuItemPrice.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          menuItemId: id,
          servingId: b.servingId ?? null,
          optionId: b.optionId ?? null,
          channel,
          kind: b.tonight ? 'TONIGHT' : 'NORMAL',
          state: waits ? 'WAITS_FOR_YES' : 'STARTING',
          amount,
          startsOnDay: from,
          endsOnDay: b.tonight ? today : null,
          recipeCostThen: cost,
          movePercent,
          setById: me.id,
          words: b.words?.trim() || null,
        },
      });
      if (!waits && from <= today) await this.start(tx, ctx, p.id, me.id);
      return p;
    });
    if (waits)
      await this.alerts.raise(this.prisma as unknown as Tx, ctx, {
        kind: 'PRICE_WAITS_FOR_OWNER' as any,
        subjectType: 'MenuItemPrice',
        subjectId: row.id,
        summary: `${d.name}: ${was!.toFixed(0)} to ${amount.toFixed(0)} (${movePercent!.toFixed(0)} %) waits for the owner`,
        payload: {
          menuItemId: id,
          was: was!.toFixed(2),
          then: amount.toFixed(2),
          movePercent: movePercent!.toFixed(2),
        },
      });
    await this.audit.log({
      actorUserId: me.id,
      action: 'PRICE_SET',
      entityType: 'MenuItem',
      entityId: id,
      metadata: {
        branchId: ctx.branchId,
        priceId: row.id,
        amount: amount.toFixed(2),
        channel,
        from,
        waits,
        tonight: !!b.tonight,
      },
    });
    return this.priceShape(
      await this.prisma.menuItemPrice.findUniqueOrThrow({ where: { id: row.id } }),
    );
  }

  async answerPrice(ctx: Ctx, me: Me, priceId: string, b: { yes: boolean; why?: string }) {
    const p = await this.prisma.menuItemPrice.findFirst({
      where: { id: priceId, branchId: ctx.branchId },
    });
    if (!p) throw new NotFoundException('No such price here');
    if (p.state !== 'WAITS_FOR_YES')
      throw new ConflictException({ code: 'STATE', message: 'This price waits for nobody' });
    if (p.setById === me.id)
      throw new ForbiddenException({
        code: 'OWN_YES',
        message: 'Somebody else says yes to a price you set',
      });
    if (!(await rightsHere(this.prisma as any, me.id, ctx)).jobRoles.includes('OWNER'))
      throw new ForbiddenException({
        code: 'OWNERS_YES',
        message: 'A price more than 20 % up or down waits for the owner',
      });
    const today = await dayNow(this.prisma, ctx);
    await this.prisma.$transaction(async (tx) => {
      await tx.menuItemPrice.update({
        where: { id: p.id },
        data: {
          state: b.yes ? 'STARTING' : 'REFUSED',
          answeredById: me.id,
          answeredAt: clock.now(),
          words: b.why?.trim() || p.words,
        },
      });
      if (b.yes && p.startsOnDay <= today) await this.start(tx, ctx, p.id, me.id);
    });
    await this.alerts.clear(
      this.prisma as unknown as Tx,
      ctx,
      'PRICE_WAITS_FOR_OWNER' as any,
      'MenuItemPrice',
      p.id,
    );
    return this.priceShape(
      await this.prisma.menuItemPrice.findUniqueOrThrow({ where: { id: p.id } }),
    );
  }

  /** A price that has not started is taken back; one that has started stays (the past keeps it). */
  async takeBackPrice(ctx: Ctx, me: Me, priceId: string) {
    const p = await this.prisma.menuItemPrice.findFirst({
      where: { id: priceId, branchId: ctx.branchId },
    });
    if (!p) throw new NotFoundException('No such price here');
    if (!['STARTING', 'WAITS_FOR_YES'].includes(p.state))
      throw new ConflictException({
        code: 'STARTED',
        message: 'This price has started; set another instead',
      });
    const done = await this.prisma.menuItemPrice.update({
      where: { id: p.id },
      data: { state: 'TAKEN_BACK', takenBackById: me.id, takenBackAt: clock.now() },
    });
    await this.alerts.clear(
      this.prisma as unknown as Tx,
      ctx,
      'PRICE_WAITS_FOR_OWNER' as any,
      'MenuItemPrice',
      p.id,
    );
    return this.priceShape(done);
  }

  /**
   * T16B-D23: prices whose day has come start at the close of the day before (and at the moment
   * they are set, for today). One-night prices end; the normal price comes back.
   */
  async applyDue(db: Db, ctx: Ctx, day: string) {
    const ended = await db.menuItemPrice.findMany({
      where: { branchId: ctx.branchId, kind: 'TONIGHT', state: 'LIVE', endsOnDay: { lt: day } },
    });
    for (const p of ended) {
      await db.menuItemPrice.update({
        where: { id: p.id },
        data: { state: 'ENDED', endedAt: clock.now() },
      });
      const normal = await db.menuItemPrice.findFirst({
        where: {
          menuItemId: p.menuItemId,
          channel: p.channel,
          servingId: p.servingId,
          optionId: p.optionId,
          kind: 'NORMAL',
          state: 'LIVE',
        },
      });
      const back = normal?.amount ?? null;
      if (back) await this.writeOnButton(db, p, back);
    }
    const due = await db.menuItemPrice.findMany({
      where: { branchId: ctx.branchId, state: 'STARTING', startsOnDay: { lte: day } },
      orderBy: { createdAt: 'asc' },
    });
    for (const p of due) await this.start(db, ctx, p.id, null);
    return { started: due.length, ended: ended.length };
  }

  // ── resting, back, retired ──

  async rest(ctx: Ctx, me: Me, id: string, b: { untilDay?: string; words?: string }) {
    const d = await this.one(ctx, id);
    if (d.dishState !== 'ON_THE_MENU')
      throw new ConflictException({
        code: 'STATE',
        message: `The dish is ${this.words(d.dishState)}`,
      });
    if (b.untilDay && !/^\d{4}-\d{2}-\d{2}$/.test(b.untilDay))
      throw new BadRequestException({ code: 'DAY', message: 'Rests until a business day' });
    await this.prisma.$transaction(async (tx) => {
      await this.setState(tx, ctx, d, 'RESTING', me.id, b.words ?? null, d.recipeVersionNo);
      await tx.menuItem.update({ where: { id }, data: { restsUntil: b.untilDay ?? null } });
    });
    return this.read(ctx, id);
  }

  async back(ctx: Ctx, me: Me, id: string, b: { words?: string } = {}) {
    const d = await this.one(ctx, id);
    if (d.dishState !== 'RESTING')
      throw new ConflictException({
        code: 'STATE',
        message: `The dish is ${this.words(d.dishState)}`,
      });
    if (!d.price.gt(0))
      throw new ConflictException({ code: 'NO_PRICE', message: 'A dish comes back with a price' });
    await this.prisma.$transaction(async (tx) => {
      await this.setState(tx, ctx, d, 'ON_THE_MENU', me.id, b.words ?? null, d.recipeVersionNo);
      await tx.menuItem.update({ where: { id }, data: { restsUntil: null } });
    });
    return this.read(ctx, id);
  }

  async retire(ctx: Ctx, me: Me, id: string, b: { words?: string }) {
    const d = await this.one(ctx, id);
    if (d.dishState === 'RETIRED') return this.read(ctx, id);
    await this.prisma.$transaction((tx) =>
      this.setState(tx, ctx, d, 'RETIRED', me.id, b.words ?? null, d.recipeVersionNo),
    );
    return this.read(ctx, id);
  }

  /** A cook adds an allergy; one carried by an ingredient is never taken away. */
  async addAllergy(ctx: Ctx, me: Me, id: string, b: { allergen: string; remove?: boolean }) {
    const d = await this.one(ctx, id);
    const a = b.allergen?.trim().toLowerCase();
    if (!a) throw new BadRequestException({ code: 'ALLERGEN', message: 'Name the allergy' });
    const live = await this.prisma.recipeVersion.findFirst({
      where: { menuItemId: id, state: 'LIVE' },
      include: { lines: true },
    });
    const fromIngredients = await this.ingredientAllergens(this.prisma, live?.lines ?? []);
    if (b.remove) {
      if (fromIngredients.includes(a))
        throw new ForbiddenException({
          code: 'FROM_INGREDIENT',
          message: `${a} comes with an ingredient: it is never taken off`,
        });
      throw new ForbiddenException({
        code: 'NEVER_REMOVED',
        message: 'An allergy is added, never taken away',
      });
    }
    if (!d.allergensAdded.includes(a))
      await this.prisma.menuItem.update({ where: { id }, data: { allergensAdded: { push: a } } });
    await this.audit.log({
      actorUserId: me.id,
      action: 'DISH_ALLERGY_ADDED',
      entityType: 'MenuItem',
      entityId: id,
      metadata: { branchId: ctx.branchId, allergen: a },
    });
    return this.read(ctx, id);
  }

  /** Waking resting dishes whose day has come (the day's close, like prices). */
  async wakeResting(db: Db, ctx: Ctx, day: string) {
    const rows = await db.menuItem.findMany({
      where: { branchId: ctx.branchId, dishState: 'RESTING', restsUntil: { lte: day } },
    });
    for (const d of rows) {
      if (!d.price.gt(0)) continue;
      await this.setState(db, ctx, d, 'ON_THE_MENU', null, `Back on ${day}`, d.recipeVersionNo);
      await db.menuItem.update({ where: { id: d.id }, data: { restsUntil: null } });
    }
    return rows.length;
  }

  // ── inside ──

  private async start(db: Db, ctx: Ctx, priceId: string, byId: string | null) {
    const p = await db.menuItemPrice.findUniqueOrThrow({ where: { id: priceId } });
    const now = clock.now();
    if (p.kind === 'NORMAL')
      await db.menuItemPrice.updateMany({
        where: {
          menuItemId: p.menuItemId,
          channel: p.channel,
          servingId: p.servingId,
          optionId: p.optionId,
          kind: 'NORMAL',
          state: 'LIVE',
          id: { not: p.id },
        },
        data: { state: 'ENDED', endedAt: now, endsOnDay: p.startsOnDay },
      });
    await db.menuItemPrice.update({ where: { id: p.id }, data: { state: 'LIVE', liveAt: now } });
    await this.writeOnButton(db, p, p.amount);
    const d = await db.menuItem.findUniqueOrThrow({ where: { id: p.menuItemId } });
    if (
      d.dishState === 'WAITS_FOR_A_PRICE' &&
      p.channel === 'TABLE' &&
      !p.servingId &&
      !p.optionId
    ) {
      await this.setState(
        db,
        ctx,
        d,
        'ON_THE_MENU',
        byId,
        `Priced ${p.amount.toFixed(0)}`,
        d.recipeVersionNo,
      );
      const v = await db.recipeVersion.findFirst({
        where: { menuItemId: d.id, state: 'WRITTEN' },
        orderBy: { versionNo: 'desc' },
        include: { lines: true },
      });
      if (v) {
        await this.goLive(db, ctx, d.id, v);
        await db.recipeVersion.update({
          where: { id: v.id },
          data: { state: 'LIVE', liveAt: now },
        });
      }
    }
  }

  /** The price on the button: the dish's, a serving's or an option's, for the table (T16B-D24). */
  private async writeOnButton(
    db: Db,
    p: { menuItemId: string; channel: string; servingId: string | null; optionId: string | null },
    amount: Decimal,
  ) {
    if (p.channel !== 'TABLE') return;
    if (p.servingId)
      await db.menuItemServing.update({ where: { id: p.servingId }, data: { price: amount } });
    else if (p.optionId)
      await db.modifierOption.update({
        where: { id: p.optionId },
        data: { priceDelta: amount } as any,
      });
    else await db.menuItem.update({ where: { id: p.menuItemId }, data: { price: amount } });
  }

  /** A version goes live: the one before is replaced (kept), and the stock's recipe rows follow it (T16B-D14). */
  private async goLive(
    db: Db,
    ctx: Ctx,
    menuItemId: string,
    v: {
      id: string;
      versionNo: number;
      lines: { inventoryItemId: string; amount: Decimal; unit: string; amountBase: number }[];
    },
  ) {
    await db.recipeVersion.updateMany({
      where: { menuItemId, state: 'LIVE', id: { not: v.id } },
      data: { state: 'REPLACED' },
    });
    await db.recipeIngredient.deleteMany({
      where: { menuItemId, menuItemServingId: null, modifierOptionId: null },
    });
    for (const l of v.lines) {
      const inv = await db.inventoryItem.findUniqueOrThrow({ where: { id: l.inventoryItemId } });
      await db.recipeIngredient.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          menuItemId,
          inventoryItemId: l.inventoryItemId,
          qtyPerUnit: new Decimal(l.amountBase)
            .div(unitInfo(inv.unit ?? l.unit)?.perBase ?? 1)
            .toDecimalPlaces(3),
          amountBase: l.amountBase,
          unit: inv.unit ?? l.unit,
          notes: `T16B version ${v.versionNo}`,
        },
      });
    }
    await db.menuItem.update({ where: { id: menuItemId }, data: { recipeVersionNo: v.versionNo } });
  }

  private async newVersion(
    db: Db,
    ctx: Ctx,
    menuItemId: string,
    versionNo: number,
    byId: string,
    kind: 'FROM_NOW_ON' | 'CORRECTION',
    state: 'WRITTEN' | 'WAITS_FOR_MANAGER',
    lines: {
      inventoryItemId: string;
      amount: Decimal;
      unit: string;
      weightWord: WeightWord;
      yieldPercent: Decimal | null;
      amountBase: number;
      note: string | null;
    }[],
    words: string | null,
    costBefore: Decimal | null = null,
    costThen: Decimal | null = null,
  ) {
    return db.recipeVersion.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        menuItemId,
        versionNo,
        kind,
        state,
        writtenById: byId,
        words,
        costBefore,
        costThen,
        lines: { create: lines },
      },
      include: { lines: true },
    });
  }

  private async linesOf(ctx: Ctx, input: RecipeLineInput[]) {
    const out = [];
    for (const l of input) {
      const inv = await this.prisma.inventoryItem.findFirst({
        where: { id: l.inventoryItemId, branchId: ctx.branchId },
      });
      if (!inv)
        throw new BadRequestException({ code: 'INGREDIENT', message: 'No such stock item here' });
      const word = l.weightWord ?? 'AS_BOUGHT';
      out.push({
        inventoryItemId: inv.id,
        amount: new Decimal(l.amount),
        unit: l.unit,
        weightWord: word,
        yieldPercent: l.yieldPercent == null ? null : new Decimal(l.yieldPercent),
        amountBase: asBoughtBase(l.amount, l.unit, word, l.yieldPercent, inv.stockKind),
        note: l.note ?? null,
      });
    }
    return out;
  }

  /** The cost of a plate: what leaves the shelf, at the moving cost. Null when no line has a cost. */
  async costOf(db: Db, lines: { inventoryItemId: string; amountBase: number }[]) {
    if (!lines.length) return null;
    let sum = new Decimal(0);
    for (const l of lines) {
      const inv = await db.inventoryItem.findUnique({
        where: { id: l.inventoryItemId },
        select: { costPerBase: true },
      });
      sum = sum.add(new Decimal(inv?.costPerBase ?? 0).mul(l.amountBase));
    }
    return sum.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  }

  private async ingredientAllergens(db: Db, lines: { inventoryItemId: string }[]) {
    if (!lines.length) return [];
    const inv = await db.inventoryItem.findMany({
      where: { id: { in: lines.map((l) => l.inventoryItemId) } },
      select: { allergens: true },
    });
    return [...new Set(inv.flatMap((i) => i.allergens.map((a) => a.toLowerCase())))].sort();
  }

  private async allergiesOf(
    db: Db,
    d: { allergensAdded: string[] },
    lines: { inventoryItemId: string }[],
  ) {
    const fromIngredients = await this.ingredientAllergens(db, lines);
    return {
      fromIngredients,
      added: d.allergensAdded,
      all: [...new Set([...fromIngredients, ...d.allergensAdded])].sort(),
    };
  }

  private cleanAllergens(a?: string[]) {
    return [...new Set((a ?? []).map((x) => x.trim().toLowerCase()).filter(Boolean))];
  }

  private async setState(
    db: Db,
    ctx: Ctx,
    d: { id: string; dishState: DishState },
    to: DishState,
    byId: string | null,
    words: string | null,
    versionNo: number | null,
  ) {
    await db.menuItem.update({
      where: { id: d.id },
      // isActive follows the state alone: only a dish on the menu can be sold (T16B-D3b).
      data: { dishState: to, stateSince: clock.now(), isActive: to === 'ON_THE_MENU' },
    });
    await this.move(db, ctx, d.id, d.dishState, to, byId, words, versionNo);
    d.dishState = to;
  }

  private async move(
    db: Db,
    ctx: Ctx,
    menuItemId: string,
    from: DishState | null,
    to: DishState,
    byId: string | null,
    words: string | null,
    versionNo: number | null,
  ) {
    await db.dishStateMove.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        menuItemId,
        fromState: from,
        toState: to,
        byId,
        words: words?.trim() || null,
        versionNo,
        at: clock.now(),
      },
    });
  }

  private async tell(
    ctx: Ctx,
    kind: string,
    d: { id: string; name: string },
    summary: string,
    payload: Record<string, unknown> = {},
  ) {
    await this.alerts.raise(this.prisma as unknown as Tx, ctx, {
      kind: kind as any,
      subjectType: 'MenuItem',
      subjectId: d.id,
      summary,
      payload: { menuItemId: d.id, name: d.name, ...payload },
    });
  }

  private async headHere(ctx: Ctx, jobRole: 'HEAD_CHEF' | 'HEAD_BARTENDER') {
    return this.prisma.membership.count({
      where: {
        branchId: ctx.branchId,
        status: 'ACTIVE',
        role: { jobRole },
        user: { isActive: true },
      },
    });
  }

  private async stationHere(ctx: Ctx, id: string) {
    const s = await this.prisma.station.findFirst({
      where: { id, branchId: ctx.branchId, putAwayAt: null },
    });
    if (!s) throw new BadRequestException({ code: 'STATION', message: 'No such station here' });
    return s;
  }

  private async checkPhoto(ctx: Ctx, documentId: string) {
    const doc = await this.prisma.document.findFirst({
      where: { id: documentId, orgId: ctx.organizationId, status: 'ACTIVE' },
    });
    if (!doc) throw new BadRequestException({ code: 'PHOTO', message: 'No such photo' });
    if (doc.fileSizeBytes > PHOTO_MAX_BYTES)
      throw new BadRequestException({
        code: 'PHOTO_SIZE',
        message: 'A dish photo is at most 400 KB',
      });
    let head = Buffer.alloc(0);
    try {
      const fd = fs.openSync(path.join(UPLOADS_BASE, doc.storagePath), 'r');
      head = Buffer.alloc(12);
      fs.readSync(fd, head, 0, 12, 0);
      fs.closeSync(fd);
    } catch {
      throw new BadRequestException({ code: 'PHOTO', message: 'The photo cannot be read' });
    }
    if (!photoKind(head))
      throw new BadRequestException({
        code: 'PHOTO_KIND',
        message: 'A dish photo is a JPEG, PNG or WebP picture',
      });
  }

  private checkHours(h: DishInput['sellHours']) {
    if (!h) return;
    const hm = /^([01]\d|2[0-3]):[0-5]\d$/;
    if ((h.from && !hm.test(h.from)) || (h.to && !hm.test(h.to)))
      throw new BadRequestException({ code: 'HOURS', message: 'Hours are said as 12:00' });
    if (h.days && h.days.some((x) => !Number.isInteger(x) || x < 1 || x > 7))
      throw new BadRequestException({
        code: 'HOURS',
        message: 'Days are 1 (Monday) to 7 (Sunday)',
      });
  }

  private priceShape(p: {
    id: string;
    menuItemId: string;
    servingId: string | null;
    optionId: string | null;
    channel: string;
    kind: string;
    state: string;
    amount: Decimal;
    startsOnDay: string;
    endsOnDay: string | null;
    movePercent: Decimal | null;
    recipeCostThen: Decimal | null;
    setById: string;
    answeredById: string | null;
    words: string | null;
  }) {
    return {
      id: p.id,
      menuItemId: p.menuItemId,
      servingId: p.servingId,
      optionId: p.optionId,
      channel: p.channel,
      kind: p.kind,
      state: p.state,
      amount: p.amount.toFixed(2),
      from: p.startsOnDay,
      until: p.endsOnDay,
      movePercent: p.movePercent?.toFixed(2) ?? null,
      costThen: p.recipeCostThen?.toFixed(2) ?? null,
      setById: p.setById,
      answeredById: p.answeredById,
      words: p.words,
    };
  }

  private words(s: DishState) {
    return {
      BEING_WRITTEN: 'being written',
      HEAD_CHEF_LOOKS: 'with the head chef',
      TO_WEIGH: 'waiting to be weighed',
      WAITS_FOR_A_PRICE: 'waiting for a price',
      ON_THE_MENU: 'on the menu',
      RESTING: 'resting',
      RETIRED: 'retired',
    }[s];
  }
}
