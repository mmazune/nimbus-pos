import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CrateMoveKind, Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { clock } from '../../common/clock';
import { dayHere } from '../../common/day/day-here';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { StockService } from './stock.service';
import { toBase } from './units';

type Ctx = { organizationId: string; branchId: string };
type Me = { id: string };
type Tx = Prisma.TransactionClient;
type AmountLine = { inventoryItemId: string; amount: string; unit: string; pieces?: number };

/**
 * T16B part 5: the stock acts of a bar and a store that T6 did not have. Bottles and kegs from
 * opening to finished or broken; another bottle poured than ordered; the book of crates and
 * empties by brewery; stock sent from one station's store to another, signed at both ends; goods
 * refused at the gate (never ours); a delivery counted by half and resumed; a request withdrawn
 * before it was given; what becomes of the rest of a short issue.
 */
@Injectable()
export class BarAndStoreService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly alerts: StaffAlertsService,
    private readonly stock: StockService,
  ) {}

  private async day(userId: string, ctx: Ctx) {
    try {
      return (await dayHere(this.prisma as any, ctx, { userId, open: false, early: true } as any))
        .day as string;
    } catch {
      return null;
    }
  }

  private async storeOfStation(db: Tx | PrismaService, ctx: Ctx, stationId?: string | null) {
    return stationId
      ? this.stock.storeForStation(db as any, ctx, null, { station: 'NONE', stationId })
      : this.stock.mainStore(db as any, ctx);
  }

  private async item(ctx: Ctx, id: string) {
    const it = await this.prisma.inventoryItem.findFirst({ where: { id, branchId: ctx.branchId } });
    if (!it) throw new NotFoundException('No such stock item here');
    return it;
  }

  // ── bottles and kegs ──

  async openBottle(
    ctx: Ctx,
    me: Me,
    b: { inventoryItemId: string; stationId?: string; kind?: 'BOTTLE' | 'KEG'; words?: string },
  ) {
    const it = await this.item(ctx, b.inventoryItemId);
    const store = await this.storeOfStation(this.prisma, ctx, b.stationId);
    const now = clock.now();
    const row = await this.prisma.openBottle.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        storeId: store.id,
        inventoryItemId: it.id,
        kind: b.kind ?? 'BOTTLE',
        openedById: me.id,
        openedAt: now,
        levelPercent: new Decimal(100),
        levelAt: now,
        levelById: me.id,
        words: b.words?.trim() || null,
        businessDay: await this.day(me.id, ctx),
      },
    });
    return this.bottleShape(row, it.name);
  }

  async bottleLevel(ctx: Ctx, me: Me, id: string, percent: number) {
    const bt = await this.bottle(ctx, id);
    if (bt.state !== 'OPEN')
      throw new ConflictException({ code: 'NOT_OPEN', message: 'This bottle is not open' });
    if (percent < 0 || percent > 100)
      throw new BadRequestException({ code: 'LEVEL', message: 'How full is 0 to 100 %' });
    const row = await this.prisma.openBottle.update({
      where: { id: bt.id },
      data: { levelPercent: new Decimal(percent), levelAt: clock.now(), levelById: me.id },
    });
    return this.bottleShape(row);
  }

  /** Finished (and the next one opened, if said), or broken: what was left goes as waste. */
  async endBottle(
    ctx: Ctx,
    me: Me,
    id: string,
    b: { broken?: boolean; words?: string; openNext?: boolean },
  ) {
    const bt = await this.bottle(ctx, id);
    if (bt.state !== 'OPEN')
      throw new ConflictException({ code: 'NOT_OPEN', message: 'This bottle is not open' });
    if (b.broken && !b.words?.trim())
      throw new BadRequestException({ code: 'WHY', message: 'Say how it broke' });
    const it = await this.item(ctx, bt.inventoryItemId);
    const now = clock.now();
    const done = await this.prisma.$transaction(async (tx) => {
      let next: { id: string } | null = null;
      if (!b.broken && b.openNext)
        next = await tx.openBottle.create({
          data: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            storeId: bt.storeId,
            inventoryItemId: bt.inventoryItemId,
            kind: bt.kind,
            openedById: me.id,
            openedAt: now,
            levelPercent: new Decimal(100),
            levelAt: now,
            levelById: me.id,
            businessDay: await this.day(me.id, ctx),
          },
        });
      // A broken bottle's rest (its level of one pack) leaves the shelf as waste, with a name.
      if (b.broken && it.packSize && bt.levelPercent && bt.levelPercent.gt(0)) {
        const left = new Decimal(it.packSize)
          .mul(bt.levelPercent)
          .div(100)
          .toDecimalPlaces(0)
          .toNumber();
        if (left > 0)
          await this.stock.move(tx, ctx, {
            storeId: bt.storeId,
            inventoryItemId: it.id,
            amount: -left,
            type: 'WASTE',
            reason: 'BURNT_DROPPED_OR_BROKEN',
            note: `broken ${bt.kind.toLowerCase()}: ${b.words!.trim()}`,
            refType: 'OpenBottle',
            refId: bt.id,
            userId: me.id,
          });
      }
      return tx.openBottle.update({
        where: { id: bt.id },
        data: {
          state: b.broken ? 'BROKEN' : 'FINISHED',
          endedAt: now,
          endedById: me.id,
          nextId: next?.id ?? null,
          words: b.words?.trim() || bt.words,
        },
      });
    });
    return this.bottleShape(done, it.name);
  }

  async bottles(ctx: Ctx, stationId?: string) {
    const store = stationId ? await this.storeOfStation(this.prisma, ctx, stationId) : null;
    const rows = await this.prisma.openBottle.findMany({
      where: { branchId: ctx.branchId, state: 'OPEN', ...(store ? { storeId: store.id } : {}) },
      orderBy: { openedAt: 'asc' },
    });
    return { open: rows.map((r) => this.bottleShape(r)) };
  }

  /** Another bottle poured than the one ordered: the ordered one goes back, the poured one out. */
  async substitute(
    ctx: Ctx,
    me: Me,
    b: {
      orderItemId?: string;
      orderedItemId: string;
      pouredItemId: string;
      amount: string;
      unit: string;
      stationId?: string;
      words?: string;
    },
  ) {
    if (b.orderedItemId === b.pouredItemId)
      throw new BadRequestException({ code: 'SAME', message: 'The same bottle was poured' });
    const ordered = await this.item(ctx, b.orderedItemId);
    const poured = await this.item(ctx, b.pouredItemId);
    const a = toBase(b.amount, b.unit, ordered.stockKind);
    const p = toBase(b.amount, b.unit, poured.stockKind);
    const store = await this.storeOfStation(this.prisma, ctx, b.stationId);
    const day = await this.day(me.id, ctx);
    const row = await this.prisma.$transaction(async (tx) => {
      const s = await tx.bottleSubstitution.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          orderItemId: b.orderItemId ?? null,
          orderedItemId: ordered.id,
          pouredItemId: poured.id,
          amountBase: p,
          byId: me.id,
          words: b.words?.trim() || null,
          businessDay: day,
        },
      });
      await this.stock.move(tx, ctx, {
        storeId: store.id,
        inventoryItemId: ordered.id,
        amount: a,
        type: 'SALE_REVERSAL',
        reason: 'ANOTHER_POURED',
        refType: 'BottleSubstitution',
        refId: s.id,
        userId: me.id,
        note: `${poured.name} poured instead`,
      });
      await this.stock.move(tx, ctx, {
        storeId: store.id,
        inventoryItemId: poured.id,
        amount: -p,
        type: 'SALE',
        reason: 'ANOTHER_POURED',
        refType: 'BottleSubstitution',
        refId: s.id,
        userId: me.id,
        note: `instead of ${ordered.name}`,
      });
      return s;
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'BOTTLE_SUBSTITUTED',
      entityType: 'BottleSubstitution',
      entityId: row.id,
      metadata: { branchId: ctx.branchId, ordered: ordered.id, poured: poured.id, amount: p },
    });
    return { id: row.id, ordered: ordered.name, poured: poured.name, amountBase: p };
  }

  // ── crates and empties ──

  async crateKind(
    ctx: Ctx,
    me: Me,
    b: {
      supplierName: string;
      name: string;
      piecesInCrate: number;
      depositPerCrate: string;
      depositPerPiece?: string;
      startsOn?: string;
    },
  ) {
    if (!b.supplierName?.trim() || !b.name?.trim())
      throw new BadRequestException({
        code: 'NAME',
        message: 'A crate is a brewery’s, with a name',
      });
    const row = await this.prisma.crateKind.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        supplierName: b.supplierName.trim(),
        name: b.name.trim(),
        piecesInCrate: b.piecesInCrate,
        depositPerCrate: new Decimal(b.depositPerCrate),
        depositPerPiece: b.depositPerPiece ? new Decimal(b.depositPerPiece) : null,
        startsOn:
          b.startsOn ?? (await this.day(me.id, ctx)) ?? clock.now().toISOString().slice(0, 10),
        setById: me.id,
      },
    });
    return row;
  }

  /**
   * One line in the book of crates: came full, empties in, went back, lost (a loss with a name,
   * and a second name), counted. The deposit moves with each crate and each loose bottle.
   */
  async crateMove(
    ctx: Ctx,
    me: Me,
    b: {
      crateKindId: string;
      kind: CrateMoveKind;
      crates: number;
      pieces?: number;
      whoLostIt?: string;
      secondPin?: string;
      words?: string;
      deliveryId?: string;
      eventKey?: string;
    },
  ) {
    const k = await this.prisma.crateKind.findFirst({
      where: { id: b.crateKindId, branchId: ctx.branchId },
    });
    if (!k) throw new NotFoundException('No such crate here');
    if (!Number.isInteger(b.crates) || b.crates < 0 || (b.pieces ?? 0) < 0)
      throw new BadRequestException({
        code: 'COUNT',
        message: 'Crates and bottles are whole numbers',
      });
    let secondById: string | null = null;
    if (b.kind === 'LOST') {
      if (!b.whoLostIt?.trim())
        throw new BadRequestException({ code: 'WHO', message: 'A lost crate says whose it was' });
      if (!b.secondPin)
        throw new ForbiddenException({
          code: 'NEEDS_SUPERVISOR_PIN',
          message: 'A lost crate takes a second name',
        });
      secondById = await this.stock.approverFromPin(ctx, b.secondPin, me.id);
    }
    const value = new Decimal(k.depositPerCrate)
      .mul(b.crates)
      .add(new Decimal(k.depositPerPiece ?? 0).mul(b.pieces ?? 0))
      .toDecimalPlaces(2);
    const row = await this.prisma.crateMove.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        crateKindId: k.id,
        kind: b.kind,
        crates: b.crates,
        pieces: b.pieces ?? 0,
        value,
        deliveryId: b.deliveryId ?? null,
        businessDay: await this.day(me.id, ctx),
        byId: me.id,
        secondById,
        whoLostIt: b.whoLostIt?.trim() || null,
        words: b.words?.trim() || null,
        eventKey: b.eventKey ?? null,
      },
    });
    if (b.kind === 'LOST')
      await this.audit.log({
        actorUserId: me.id,
        action: 'CRATE_LOST',
        entityType: 'CrateMove',
        entityId: row.id,
        metadata: {
          branchId: ctx.branchId,
          value: value.toFixed(2),
          whoLostIt: row.whoLostIt,
          secondById,
        },
      });
    return { ...row, value: row.value.toFixed(2) };
  }

  /** The book by brewery: crates here, empties here, deposit held, lost as a loss with names. */
  async crateBook(ctx: Ctx) {
    const kinds = await this.prisma.crateKind.findMany({
      where: { branchId: ctx.branchId },
      orderBy: [{ supplierName: 'asc' }, { name: 'asc' }],
    });
    const moves = await this.prisma.crateMove.findMany({
      where: { branchId: ctx.branchId },
      orderBy: { at: 'asc' },
    });
    return {
      kinds: kinds.map((k) => {
        const m = moves.filter((x) => x.crateKindId === k.id);
        const sum = (kind: CrateMoveKind) =>
          m.filter((x) => x.kind === kind).reduce((s, x) => s + x.crates, 0);
        const full = sum('CAME_FULL');
        const emptiesIn = sum('EMPTIES_IN');
        const back = sum('WENT_BACK');
        const lost = sum('LOST');
        const here = full - back - lost;
        const lastCount = [...m].reverse().find((x) => x.kind === 'COUNTED');
        return {
          id: k.id,
          brewery: k.supplierName,
          name: k.name,
          depositPerCrate: k.depositPerCrate.toFixed(2),
          cratesHere: here,
          emptiesHere: emptiesIn - back,
          depositHeld: new Decimal(k.depositPerCrate).mul(here).toFixed(2),
          lost: {
            crates: lost,
            value: m
              .filter((x) => x.kind === 'LOST')
              .reduce((s, x) => s.add(x.value), new Decimal(0))
              .toFixed(2),
            names: [...new Set(m.filter((x) => x.kind === 'LOST').map((x) => x.whoLostIt))],
          },
          counted: lastCount
            ? { crates: lastCount.crates, at: lastCount.at, differs: lastCount.crates - here }
            : null,
        };
      }),
    };
  }

  // ── station to station ──

  async sendToStation(
    ctx: Ctx,
    me: Me,
    b: { fromStationId: string; toStationId: string; lines: AmountLine[]; words?: string },
  ) {
    if (b.fromStationId === b.toStationId)
      throw new BadRequestException({ code: 'SAME', message: 'A station does not send to itself' });
    if (!b.lines?.length)
      throw new BadRequestException({ code: 'LINES', message: 'Say what goes' });
    const from = await this.storeOfStation(this.prisma, ctx, b.fromStationId);
    const to = await this.storeOfStation(this.prisma, ctx, b.toStationId);
    if (from.id === to.id)
      throw new BadRequestException({
        code: 'SAME_STORE',
        message: 'Both stations take from the same store: nothing moves',
      });
    const lines: {
      inventoryItemId: string;
      name: string;
      amountBase: number;
      pieces: number | null;
    }[] = [];
    for (const l of b.lines) {
      const it = await this.item(ctx, l.inventoryItemId);
      lines.push({
        inventoryItemId: it.id,
        name: it.name,
        amountBase: toBase(l.amount, l.unit, it.stockKind),
        pieces: l.pieces ?? null,
      });
    }
    const now = clock.now();
    const t = await this.prisma.$transaction(async (tx) => {
      const row = await tx.stockTransfer.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          fromStoreId: from.id,
          toStoreId: to.id,
          lines: lines as unknown as Prisma.InputJsonValue,
          sentById: me.id,
          sentAt: now,
          words: b.words?.trim() || null,
          businessDay: await this.day(me.id, ctx),
        },
      });
      // It leaves the sender's shelf now; it stands on the other only when signed for there.
      for (const l of lines)
        await this.stock.move(tx, ctx, {
          storeId: from.id,
          inventoryItemId: l.inventoryItemId,
          amount: -l.amountBase,
          type: 'ISSUE_OUT',
          refType: 'StockTransfer',
          refId: row.id,
          userId: me.id,
          pieces: l.pieces ?? undefined,
          dedupeKey: `T16B-TR:${row.id}:${l.inventoryItemId}:OUT`,
        } as any);
      return row;
    });
    return this.transferShape(t);
  }

  async receiveFromStation(ctx: Ctx, me: Me, id: string, b: { refuse?: boolean; words?: string }) {
    const t = await this.prisma.stockTransfer.findFirst({ where: { id, branchId: ctx.branchId } });
    if (!t) throw new NotFoundException('No such move here');
    if (t.state !== 'ON_ITS_WAY')
      throw new ConflictException({ code: 'DONE', message: 'Signed for already' });
    if (t.sentById === me.id)
      throw new ForbiddenException({
        code: 'SAME_HANDS',
        message: 'Somebody at the other end signs for it',
      });
    const lines = t.lines as unknown as {
      inventoryItemId: string;
      amountBase: number;
      pieces: number | null;
    }[];
    const into = b.refuse ? t.fromStoreId : t.toStoreId;
    const done = await this.prisma.$transaction(async (tx) => {
      const row = await tx.stockTransfer.updateMany({
        where: { id: t.id, state: 'ON_ITS_WAY' },
        data: {
          state: b.refuse ? 'REFUSED' : 'RECEIVED',
          receivedById: me.id,
          receivedAt: clock.now(),
          words: b.words?.trim() || t.words,
        },
      });
      if (!row.count) throw new ConflictException({ code: 'DONE', message: 'Signed for already' });
      for (const l of lines)
        await this.stock.move(tx, ctx, {
          storeId: into,
          inventoryItemId: l.inventoryItemId,
          amount: l.amountBase,
          type: 'ISSUE_IN',
          refType: 'StockTransfer',
          refId: t.id,
          userId: me.id,
          pieces: l.pieces ?? undefined,
          dedupeKey: `T16B-TR:${t.id}:${l.inventoryItemId}:IN`,
        } as any);
      return tx.stockTransfer.findUniqueOrThrow({ where: { id: t.id } });
    });
    return this.transferShape(done);
  }

  // ── the gate ──

  /** Refused at the gate, with a photo and a reason. Never ours: no stock row, no paper. */
  async refuseAtGate(
    ctx: Ctx,
    me: Me,
    b: {
      supplierName: string;
      what: string;
      inventoryItemId?: string;
      amount?: string;
      unit?: string;
      why: string;
      photoDocumentId: string;
      deliveryId?: string;
    },
  ) {
    if (!b.why?.trim())
      throw new BadRequestException({ code: 'WHY', message: 'Say why it was refused' });
    if (!b.photoDocumentId)
      throw new BadRequestException({ code: 'PHOTO', message: 'A refusal carries a photo' });
    const doc = await this.prisma.document.findFirst({
      where: { id: b.photoDocumentId, orgId: ctx.organizationId, status: 'ACTIVE' },
    });
    if (!doc) throw new BadRequestException({ code: 'PHOTO', message: 'No such photo' });
    const it = b.inventoryItemId ? await this.item(ctx, b.inventoryItemId) : null;
    const row = await this.prisma.gateRefusal.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        deliveryId: b.deliveryId ?? null,
        supplierName: b.supplierName.trim(),
        inventoryItemId: it?.id ?? null,
        what: b.what.trim(),
        amountBase: it && b.amount && b.unit ? toBase(b.amount, b.unit, it.stockKind) : null,
        why: b.why.trim(),
        photoDocumentId: doc.id,
        byId: me.id,
        businessDay: await this.day(me.id, ctx),
      },
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'REFUSED_AT_GATE',
      entityType: 'GateRefusal',
      entityId: row.id,
      metadata: { branchId: ctx.branchId, supplierName: row.supplierName, why: row.why },
    });
    return row;
  }

  // ── deliveries counted by half ──

  async startCounting(
    ctx: Ctx,
    me: Me,
    b: { supplierName?: string; storeId?: string; purchaseOrderId?: string; lines: unknown[] },
  ) {
    const store = b.storeId
      ? await this.prisma.store.findFirst({ where: { id: b.storeId, branchId: ctx.branchId } })
      : await this.stock.mainStore(this.prisma as any, ctx);
    if (!store) throw new NotFoundException('No such store here');
    return this.prisma.delivery.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        storeId: store.id,
        purchaseOrderId: b.purchaseOrderId ?? null,
        supplierName: b.supplierName ?? null,
        receivedById: me.id,
        state: 'COUNTING',
        draft: { lines: b.lines ?? [] } as Prisma.InputJsonValue,
        pausedAt: clock.now(),
        businessDay: await this.day(me.id, ctx),
      },
    });
  }

  async saveCounting(ctx: Ctx, me: Me, id: string, b: { lines: unknown[] }) {
    const d = await this.prisma.delivery.findFirst({ where: { id, branchId: ctx.branchId } });
    if (!d) throw new NotFoundException('No such delivery here');
    if (d.state !== 'COUNTING')
      throw new ConflictException({
        code: 'TAKEN_IN',
        message: 'This delivery was taken in already',
      });
    return this.prisma.delivery.update({
      where: { id },
      data: { draft: { lines: b.lines ?? [] } as Prisma.InputJsonValue, pausedAt: clock.now() },
    });
  }

  async counting(ctx: Ctx) {
    return {
      deliveries: await this.prisma.delivery.findMany({
        where: { branchId: ctx.branchId, state: 'COUNTING' },
        orderBy: { createdAt: 'asc' },
      }),
    };
  }

  /** The second name signs goods nobody ordered, after they came in. */
  async signUnordered(ctx: Ctx, me: Me, id: string) {
    const d = await this.prisma.delivery.findFirst({ where: { id, branchId: ctx.branchId } });
    if (!d) throw new NotFoundException('No such delivery here');
    if (!d.notOrdered)
      throw new ConflictException({ code: 'ORDERED', message: 'This delivery had an order' });
    if (d.secondById) throw new ConflictException({ code: 'SIGNED', message: 'Signed already' });
    if (d.receivedById === me.id)
      throw new ForbiddenException({
        code: 'SAME_HANDS',
        message: 'Somebody else signs what you took in',
      });
    const done = await this.prisma.delivery.update({ where: { id }, data: { secondById: me.id } });
    await this.alerts.clear(
      this.prisma as unknown as Tx,
      ctx,
      'STOCK_SECOND_NAME' as any,
      'Delivery',
      id,
    );
    return { id: done.id, secondById: done.secondById };
  }

  // ── requests ──

  /** Taken back by whoever asked, before it was given. */
  async withdrawRequest(ctx: Ctx, me: Me, id: string) {
    const r = await this.prisma.storeRequest.findFirst({ where: { id, branchId: ctx.branchId } });
    if (!r) throw new NotFoundException('No such request here');
    if (r.status !== 'REQUESTED')
      throw new ConflictException({
        code: 'GIVEN',
        message: 'Only a request not yet given is withdrawn',
      });
    if (r.requestedById !== me.id)
      throw new ForbiddenException({ code: 'NOT_YOURS', message: 'Whoever asked takes it back' });
    const done = await this.prisma.storeRequest.updateMany({
      where: { id, status: 'REQUESTED' },
      data: { status: 'WITHDRAWN', withdrawnAt: clock.now(), withdrawnById: me.id },
    });
    if (!done.count)
      throw new ConflictException({ code: 'GIVEN', message: 'It was given meanwhile' });
    await this.alerts.clear(
      this.prisma as unknown as Tx,
      ctx,
      'REQUEST_WAITING',
      'StoreRequest',
      id,
    );
    return this.prisma.storeRequest.findUniqueOrThrow({ where: { id } });
  }

  /** The rest of a short issue: to buy, tomorrow, or not needed. */
  async restOfRequest(ctx: Ctx, me: Me, id: string, outcome: 'TO_BUY' | 'TOMORROW' | 'NOT_NEEDED') {
    const r = await this.prisma.storeRequest.findFirst({
      where: { id, branchId: ctx.branchId },
      include: { lines: true },
    });
    if (!r) throw new NotFoundException('No such request here');
    if (!['ISSUED', 'RECEIVED_SHORT', 'RECEIVED'].includes(r.status))
      throw new ConflictException({
        code: 'NOT_GIVEN',
        message: 'Only a request given short has a rest',
      });
    if (r.restOutcome)
      throw new ConflictException({ code: 'SAID', message: `Said already: ${r.restOutcome}` });
    const done = await this.prisma.storeRequest.update({
      where: { id },
      data: { restOutcome: outcome, restById: me.id, restAt: clock.now() },
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'REQUEST_REST',
      entityType: 'StoreRequest',
      entityId: id,
      metadata: { branchId: ctx.branchId, outcome },
    });
    return done;
  }

  // ── shapes ──

  private async bottle(ctx: Ctx, id: string) {
    const b = await this.prisma.openBottle.findFirst({ where: { id, branchId: ctx.branchId } });
    if (!b) throw new NotFoundException('No such bottle here');
    return b;
  }

  private bottleShape(
    b: {
      id: string;
      inventoryItemId: string;
      kind: string;
      state: string;
      levelPercent: Decimal | null;
      openedAt: Date;
      openedById: string;
      endedAt: Date | null;
      nextId: string | null;
      words: string | null;
      storeId: string;
    },
    name?: string,
  ) {
    return {
      id: b.id,
      inventoryItemId: b.inventoryItemId,
      name: name ?? null,
      kind: b.kind,
      state: b.state,
      levelPercent: b.levelPercent?.toString() ?? null,
      openedAt: b.openedAt,
      openedById: b.openedById,
      endedAt: b.endedAt,
      nextId: b.nextId,
      words: b.words,
      storeId: b.storeId,
    };
  }

  private transferShape(t: {
    id: string;
    fromStoreId: string;
    toStoreId: string;
    state: string;
    lines: Prisma.JsonValue;
    sentById: string;
    sentAt: Date;
    receivedById: string | null;
    receivedAt: Date | null;
    words: string | null;
  }) {
    return {
      id: t.id,
      fromStoreId: t.fromStoreId,
      toStoreId: t.toStoreId,
      state: t.state,
      lines: t.lines,
      sentById: t.sentById,
      sentAt: t.sentAt,
      receivedById: t.receivedById,
      receivedAt: t.receivedAt,
      words: t.words,
    };
  }
}
