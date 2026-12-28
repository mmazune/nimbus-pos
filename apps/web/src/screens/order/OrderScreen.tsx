/**
 * The one order screen (R1): one tap on a table opens it, full screen, for every
 * role. Rights change the buttons, not the screen. Drawings: Order-Empty,
 * Order-Terminal, Order-Other, Order-Laptop, Supervisor-Table, Supervisor-Void,
 * Cashier-Pay, and the phone set (Order-Phone, -Check, -Item).
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ActionTile, Banner, Button, Card, KitIcon, OrderHeader, Pill, Sheet, SquareAction, Stepper, Text } from "@/components/kit";
import { refusalSentence } from "@/lib/api/refusals";
import { useAuth } from "@/lib/auth/AuthProvider";

import { loadItemChoices, soldSince, type MenuChoiceGroup, type MenuItem, type MenuServing } from "./data/menu";
import { useMenu } from "./data/useMenu";
import { formatMoney, toMinor } from "./data/money";
import { hasOpenTill, sentRounds, takeOverWithSupervisorPin, type LineChoice, type OrderLineModel } from "./data/order";
import { TakeOverSheet } from "./parts/TakeOverSheet";
import { addTip, cancelPending, changeMethod, confirmPending, listHappyHours, loadPayExtras, payPending, stableKey, withHappyHours } from "./data/exceptions";
import { SoldOutItemSheet } from "./parts/SoldOutItemSheet";
import { RefundSheet } from "../receipts/ReceiptsScreen";
import { orderRaw, payByReference, receiptOf, sharesOf } from "./data/order";
import { billState, printKey, printReceiptOnServer } from "./data/printing";
import { BillSheet } from "./parts/BillSheet";
import { filledAction, rightsFor, withAllowedActions, type OrderRole } from "./data/rights";
import { unitPriceOf, useOrderSession } from "./data/useOrderSession";
import { ItemSheet, type ItemSheetResult } from "./parts/ItemSheet";
import { firstNav, MenuPane, type MenuNav, type MixerOffer } from "./parts/MenuPane";
import { OrderPanel, sendLabel, timeOf } from "./parts/OrderPanel";
import { TableActionsSheet, type Step as ActionStep } from "./parts/TableActionsSheet";
import { VOID_REASON_WORD, VoidSheet } from "./parts/VoidSheet";
import { askKey, askToVoidLine, type AskedRequest } from "./data/order";
import { useMyAsks } from "./data/useMyAsks";
import { PinSheet, type PinFact } from "../shared/PinSheet";
import { personShort, type ApprovalRequest } from "../shared/approval-requests";
import { useAttemptKey } from "../shared/attempt-key";
import { useLine } from "../shared/useLine";
import { shortNumber } from "../shared/words";
import { PayPane } from "./parts/PayPane";
import { PhoneOrderScreen } from "./phone/PhoneOrderScreen";
import { useIsPhone } from "./useIsPhone";

export type OrderScreenProps = {
  role: OrderRole;
  /** null for a takeaway or tableless order opened by id. */
  tableId: string | null;
  tableLabel: string | null;
  /** Open this order (Find bill, Find order, `?orderId=`). */
  orderId?: string | null;
  seats?: number | null;
  /** "touch": full screen over the shell. "laptop": under the manager's top bar (Order-Laptop). */
  frame?: "touch" | "laptop";
  /** Where the laptop breadcrumb starts, e.g. "Floor › Main hall". */
  trail?: string;
  onClose: () => void;
  /** The floor should re-read after a send, void or payment. */
  onChanged?: () => void;
  /** A booking on a table with no order: seat them here first (Table-Life, "Reserved"). */
  reservation?: { title: string; detail: string; onSeat: () => Promise<boolean> } | null;
  /** Why this person cannot order right now (a waiter whose shift is not open). */
  orderingBlocked?: { title: string; detail: string } | null;
};

const MIXER = /mixer/i;
const DRINKS = (l: OrderLineModel, item: MenuItem | undefined) => item?.sectionKey === "DRINKS" || l.station === "BAR";

export function tableTitle(label: string) {
  return /^\d+$/.test(label.trim()) ? `Table ${label.trim()}` : label.trim();
}

function openFor(iso: string | null, now: number) {
  if (!iso) return null;
  const mins = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (mins < 60) return `open ${mins} min`;
  return `open ${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, "0")}`;
}

export type SheetState =
  | { kind: "item"; item: MenuItem; groups: MenuChoiceGroup[]; initial: ItemSheetResult; mode: "add" | "edit"; lineKey?: string }
  | { kind: "leave" }
  | { kind: "void"; line: OrderLineModel }
  | { kind: "actions"; step?: ActionStep }
  | { kind: "bill" }
  | { kind: "orders" }
  | { kind: "takeover" }
  | { kind: "soldOut"; item: MenuItem }
  /** A supervisor's PIN on this device, for what this person just asked. */
  | { kind: "askPin"; requestId: string; summary: string; facts: PinFact[] }
  | null;

/**
 * T14 (drawing Pay-Bill-Changed): "Printed at 20:47 for UGX 98,000. 1 Chocolate cake was added at 20:55."
 * The lines sent after the print time, in words.
 */
export function changedWords(printedAt: string | null, printedTotal: string | null, lines: readonly OrderLineModel[]): string {
  const at = printedAt ? new Date(printedAt).getTime() : null;
  const head = `Printed${printedAt ? ` at ${timeOf(printedAt)}` : ""}${printedTotal && toMinor(printedTotal) !== null ? ` for ${formatMoney(toMinor(printedTotal) as number)}` : ""}.`;
  if (at === null) return head;
  const added = lines.filter((l) => l.state !== "voided" && l.sentAt && new Date(l.sentAt).getTime() > at);
  if (!added.length) return `${head} Something was taken off since.`;
  const said = added.slice(0, 3).map((l) => `${l.quantity} ${l.name}`);
  const last = added.map((l) => l.sentAt as string).sort().slice(-1)[0];
  const one = added.length === 1 && added[0].quantity === 1;
  return `${head} ${said.join(", ")}${added.length > 3 ? ` and ${added.length - 3} more` : ""} ${one ? "was" : "were"} added at ${timeOf(last)}.`;
}

/** The facts the PIN pad shows for a void or discount request (drawing Supervisor-PIN-Pad). */
export function askFacts(r: Pick<ApprovalRequest, "kind" | "payload" | "amount">): PinFact[] {
  const p = (r.payload ?? {}) as Record<string, unknown>;
  const ugx = (v: unknown) => {
    const m = toMinor(v);
    return m === null ? null : formatMoney(m);
  };
  if (r.kind === "VOID_LINE") {
    return [
      { label: "Void", value: `${p.quantity ?? 1} ${String(p.item ?? "item")}` },
      { label: "Value", value: ugx(p.value) ?? "—" },
      { label: "Reason", value: VOID_REASON_WORD[String(p.reason)] ?? "Something else" },
      { label: "Was it made", value: p.wasMade ? "Made, it is waste" : "Not made, back to stock" },
    ];
  }
  return [
    { label: "Discount", value: p.type === "PERCENTAGE" ? `${Number(p.value)}%` : ugx(p.value) ?? "—" },
    { label: "Off the bill", value: ugx(p.amount ?? r.amount) ?? "—" },
    { label: "Reason", value: String(p.reason ?? "") || "—" },
  ];
}

/** The line the asker reads when a supervisor has answered. */
function answeredWords(r: ApprovalRequest): string {
  const who = personShort(r.decidedBy) ?? "A supervisor";
  const p = (r.payload ?? {}) as Record<string, unknown>;
  const what = r.kind === "VOID_LINE" ? `the void of ${p.quantity ?? 1} ${String(p.item ?? "item")}` : "the discount";
  if (r.status === "APPROVED") return `${who} approved ${what}`;
  if (r.status === "DECLINED") return `${who} declined ${what}${r.decisionNote ? `: ${r.decisionNote}` : ""}`;
  return `The request for ${what} is out of date: the bill changed. Nothing was changed.`;
}

export function OrderScreen(props: OrderScreenProps) {
  const { role, tableId, tableLabel, orderId, seats, frame = "touch", trail, onClose, onChanged, reservation, orderingBlocked } = props;
  const { accessToken, branchId, user } = useAuth();
  const qc = useQueryClient();
  const ctx = useMemo(() => (accessToken && branchId ? { token: accessToken, branchId } : null), [accessToken, branchId]);
  // What the session needs before an order exists comes from the person's keys; every order button
  // then follows the server's allowedActions for this order (T8 phase 1, withAllowedActions).
  const baseRights = useMemo(() => {
    const r = rightsFor(role, user?.permissions ?? []);
    return orderingBlocked ? { ...r, canOrder: false } : r;
  }, [role, user?.permissions, orderingBlocked]);
  const [seating, setSeating] = useState(false);
  const phone = useIsPhone();

  const session = useOrderSession({
    ctx,
    tableId,
    orderId,
    canReadOthers: baseRights.canReadOthers,
    canReadPayments: baseRights.canReadPayments,
    userId: user?.id ?? null,
    tableLabel: tableLabel ? tableTitle(tableLabel) : null,
    onChanged,
  });
  const serverActions = session.order?.allowedActions ?? null;
  const rights = useMemo(() => withAllowedActions(baseRights, session.order ? serverActions : null), [baseRights, serverActions, session.order]);
  const menuQ = useMenu(ctx);
  // Happy-hour prices that are on now (re-read every minute, so a window that opens or ends shows).
  const happyQ = useQuery({
    queryKey: ["order-screen", "happy-hours", branchId],
    enabled: Boolean(ctx),
    queryFn: () => listHappyHours(ctx!),
    refetchInterval: 60_000,
    retry: false,
  });
  const happyAt = happyQ.dataUpdatedAt;
  const menu = useMemo(() => withHappyHours(menuQ.data, happyQ.data, happyAt ? new Date() : undefined), [menuQ.data, happyQ.data, happyAt]);
  const tillQ = useQuery({
    queryKey: ["order-screen", "till", branchId, user?.id],
    enabled: Boolean(ctx && baseRights.canPay),
    queryFn: () => hasOpenTill(ctx!),
    staleTime: 30_000,
  });

  const [nav, setNav] = useState<MenuNav | null>(null);
  const [armedQty, setArmedQty] = useState<number | null>(null);
  // T16A part 9: how many guests, said when the table opens (sent with the first Send).
  const [guests, setGuests] = useState<number | null>(null);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [sheet, setSheet] = useState<SheetState>(null);
  const [lastAddedKey, setLastAddedKey] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  // The service charge, the tip switch and any pending mobile money, read when paying.
  const payExtrasQ = useQuery({
    queryKey: ["order-screen", "pay-extras", branchId, session.order?.id],
    enabled: Boolean(ctx && paying && session.order?.id),
    queryFn: () => loadPayExtras(ctx!, session.order!.id),
    refetchInterval: 10_000,
  });
  const [refundOpen, setRefundOpen] = useState(false);
  const [paidDone, setPaidDone] = useState(false);
  // The shares a split recorded, read when payment opens (they live on the order's metadata).
  const rawQ = useQuery({
    queryKey: ["order-screen", "raw", branchId, session.order?.id],
    enabled: Boolean(ctx && paying && session.order?.id),
    queryFn: () => orderRaw(ctx!, session.order!.id),
    staleTime: 10_000,
  });
  const shares = useMemo(() => sharesOf(rawQ.data), [rawQ.data]);
  const [billAsked, setBillAsked] = useState(false);
  // The server's printed bill (number, version, "changed") for this order.
  const billQ = useQuery({
    queryKey: ["order-screen", "bill-state", branchId, session.order?.id],
    enabled: Boolean(ctx && session.order?.id),
    queryFn: () => billState(ctx!, session.order!.id),
    refetchInterval: 15_000,
    retry: false,
  });
  const [now, setNow] = useState(() => Date.now());
  const [toast, setToast] = useState<string | null>(null);
  // What this person asked a supervisor for on this order, and the answer arriving.
  const mayOnlyAsk = !(user?.permissions ?? []).includes("pos:order:item:void") || !(user?.permissions ?? []).includes("pos:discount:approve");
  const asks = useMyAsks(ctx, session.order?.id ?? null, mayOnlyAsk);
  const askAttempt = useAttemptKey();
  const conn = useLine();
  const [askBusy, setAskBusy] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  useEffect(() => {
    const r = asks.answered;
    if (!r) return;
    asks.clearAnswered();
    setToast(answeredWords(r));
    if (sheet?.kind === "askPin" && sheet.requestId === r.id) setSheet(null);
    void session.refresh();
    onChanged?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asks.answered]);
  /** After the ask was saved: the PIN pad opens on this device (drawing Supervisor-PIN-Pad). */
  const openAsked = (r: AskedRequest | ApprovalRequest, where: string) => {
    asks.watch(r.id);
    setSheet({
      kind: "askPin",
      requestId: r.id,
      summary: [r.kind === "VOID_LINE" ? "Void after it was sent" : "Discount", where].filter(Boolean).join(" · "),
      facts: askFacts(r as ApprovalRequest),
    });
  };
  // A fire in its 3-second undo window (drawing Order-Hold-Fire): names, the server's deadline, Undo.
  const [firing, setFiring] = useState<{ fireId: string; until: number; names: string } | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!firing) return;
    const t = window.setInterval(() => {
      setTick((n) => n + 1);
      if (Date.now() > firing.until + 500) {
        setFiring(null);
        void session.refresh();
      }
    }, 250);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firing]);
  const doFire = async () => {
    const names = session.lines.filter((l) => l.state === "unsent" && l.held && l.serverId).map((l) => l.name);
    const r = await session.fire();
    // The window is the server's (undoUntil); a terminal clock a little off still shows about 3 seconds.
    const left = Math.min(3500, Math.max(500, new Date(r?.undoUntil ?? 0).getTime() - Date.now()));
    if (r) setFiring({ fireId: r.fireId, until: Date.now() + left, names: names.join(", ") });
  };
  // Laptop: the frame sits under the manager's top bar, whose height follows the old root scale.
  const [barBottom, setBarBottom] = useState<number | null>(null);
  useEffect(() => {
    if (frame !== "laptop") return;
    const measure = () => {
      const bar = document.querySelector("[data-operational-top-nav]");
      setBarBottom(bar ? Math.round(bar.getBoundingClientRect().height) : null);
    };
    window.scrollTo(0, 0);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [frame]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (menu && !nav) setNav(firstNav(menu));
  }, [menu, nav]);

  const order = session.order;
  const closed = Boolean(order && (order.status === "CLOSED" || order.status === "VOIDED"));
  const readOnly = Boolean(session.summary) || closed;
  const summary = session.summary;
  const hasSent = session.lines.some((l) => l.state !== "unsent");
  const localUnsent = session.lines.filter((l) => l.state === "unsent" && !l.serverId);
  // An existing order still loading shows no filled button (a disabled Send would flash on a
  // closed bill whose list holds no SEND).
  const filled = (orderId || session.summary) && session.status === "loading" ? "none" : filledAction(rights, session.unsentCount, hasSent, readOnly);

  // Quantity first from a keyboard: a digit arms the next item, Esc clears it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (/^[1-9]$/.test(e.key) && !sheet) setArmedQty(Number(e.key));
      if (e.key === "Escape" && !sheet) setArmedQty(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet]);

  const choicesOf = useCallback(
    (itemId: string) =>
      // The workspace carries each item's choices; the per-item read is only for an item it did not have.
      menu?.items[itemId]?.choices ? Promise.resolve(menu.items[itemId].choices as MenuChoiceGroup[]) : qc.fetchQuery({
        queryKey: ["order-screen", "choices", branchId, itemId],
        queryFn: () => loadItemChoices(ctx!.token, ctx!.branchId, itemId),
        staleTime: 10 * 60_000,
      }),
    [branchId, ctx, menu, qc],
  );

  const [choiceError, setChoiceError] = useState<string | null>(null);

  const pick = useCallback(
    async (item: MenuItem, pickedServing: MenuServing | null) => {
      // T9 prices a happy hour only on a line sent without a serving, so an item on happy hour
      // (sold as one thing) goes without its one serving and is charged what its tile says.
      const serving = item.happyUntil && item.servings.length <= 1 ? null : pickedServing;
      // A grey item says why and since when (and offers "We have it" to those who may).
      if (item.availability.state === "soldOut") {
        setSheet({ kind: "soldOut", item });
        return;
      }
      if (readOnly || !rights.canOrder || !ctx) return;
      const quantity = armedQty ?? 1;
      setArmedQty(null);
      let groups: MenuChoiceGroup[] = [];
      try {
        groups = await choicesOf(item.id);
        setChoiceError(null);
      } catch {
        setChoiceError(`The choices for ${item.name} did not load. Try again.`);
        return;
      }
      const sheetGroups = groups.filter((g) => !MIXER.test(g.name));
      const measured = item.servings.length > 1;
      const needsSheet = measured ? sheetGroups.some((g) => g.required) : sheetGroups.length > 0;
      if (needsSheet) {
        setSheet({ kind: "item", item, groups: sheetGroups, initial: { serving, choices: [], note: "", quantity }, mode: "add" });
        return;
      }
      const line = session.add({ item, serving, choices: [], note: "", quantity });
      setLastAddedKey(line.key);
    },
    [armedQty, choicesOf, ctx, readOnly, rights.canOrder, session],
  );

  // "Add a mixer" under a measured drink just added (drawing Order-Terminal).
  const lastItemId = session.lines.find((l) => l.key === lastAddedKey)?.menuItemId ?? "none";
  const knownChoices = menu?.items[lastItemId]?.choices ?? null;
  const mixerGroupQ = useQuery({
    queryKey: ["order-screen", "choices", branchId, lastItemId],
    enabled: Boolean(ctx && lastAddedKey && !knownChoices && session.lines.some((l) => l.key === lastAddedKey)),
    queryFn: () => loadItemChoices(ctx!.token, ctx!.branchId, lastItemId),
    staleTime: 10 * 60_000,
  });
  const lastLine = session.lines.find((l) => l.key === lastAddedKey && l.state === "unsent" && !l.serverId) ?? null;
  const mixerGroup = (knownChoices ?? mixerGroupQ.data)?.find((g) => MIXER.test(g.name)) ?? null;
  const mixer: MixerOffer | null =
    lastLine && mixerGroup
      ? { line: lastLine, group: mixerGroup, currentOptionId: lastLine.choices.find((c) => c.groupId === mixerGroup.id)?.optionId ?? null }
      : null;

  const chooseMixer = (optionId: string) => {
    if (!mixer || !menu) return;
    const option = mixer.group.options.find((o) => o.id === optionId);
    const item = menu.items[mixer.line.menuItemId];
    if (!option || !item) return;
    const others = mixer.line.choices.filter((c) => c.groupId !== mixer.group.id);
    const next: LineChoice[] =
      mixer.currentOptionId === optionId
        ? others
        : [...others, { groupId: mixer.group.id, groupName: mixer.group.name, optionId, optionName: option.name, priceDeltaMinor: option.priceDeltaMinor }];
    const serving = item.servings.find((s) => s.id === mixer.line.servingId) ?? null;
    session.setChoices(mixer.line.key, next, unitPriceOf(item, serving, next));
  };

  const openLine = async (line: OrderLineModel) => {
    if (line.state === "sent") {
      if (rights.canVoidLine || rights.canAskVoidLine) {
        // A line already waiting for an answer reopens its PIN pad, never a second request.
        const waiting = asks.waiting.find((r) => r.kind === "VOID_LINE" && (r.payload as { itemId?: string } | null)?.itemId === line.serverId);
        if (waiting && !rights.canVoidLine) openAsked(waiting, title);
        else setSheet({ kind: "void", line });
      }
      return;
    }
    if (readOnly || !rights.canOrder || !menu) return;
    const item = menu.items[line.menuItemId];
    if (!item) return;
    let groups: MenuChoiceGroup[] = [];
    try {
      groups = (await choicesOf(item.id)).filter((g) => !MIXER.test(g.name));
    } catch {
      groups = [];
    }
    const serving = item.servings.find((s) => s.id === line.servingId) ?? null;
    setSheet({ kind: "item", item, groups, initial: { serving, choices: line.choices, note: line.note, quantity: line.quantity, allergy: line.allergy, takeaway: line.takeaway, hold: line.serverId ? undefined : Boolean(line.held), guest: line.guest ?? null }, mode: "edit", lineKey: line.key });
  };

  const sameAgain = () => {
    if (!menu) return;
    const latest = sentRounds(session.lines)[0];
    if (!latest) return;
    for (const l of latest.lines) {
      const item = menu.items[l.menuItemId];
      if (l.state !== "sent" || !item || !DRINKS(l, item)) continue;
      const serving = item.servings.find((s) => s.id === l.servingId) ?? null;
      session.add({ item, serving, choices: l.choices, note: l.note, quantity: l.quantity });
    }
  };
  const latestRound = sentRounds(session.lines)[0];
  const canSameAgain = Boolean(
    rights.canOrder && !readOnly && menu && latestRound?.lines.some((l) => l.state === "sent" && DRINKS(l, menu.items[l.menuItemId])),
  );

  const back = () => {
    if (paying) {
      setPaying(false);
      return;
    }
    if (localUnsent.length) setSheet({ kind: "leave" });
    else onClose();
  };

  const doSend = async () => {
    await session.send(guests);
  };

  // Print bill: the terminal's own print dialog prints the order as shown. On the waiter's
  // own table the bill request is also recorded; on another waiter's table the API refuses
  // that request to a waiter, so only the print happens (nothing is recorded, and the sheet says so).
  // The bill sheet prints through T13 (a numbered, versioned bill on the station's
  // queue); on the waiter's own table the bill request is recorded too, as before.
  const printBill = async () => {
    if (!order) return;
    setSheet({ kind: "bill" });
  };

  const personName = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Signed in";
  const initials = (((user?.firstName ?? "").charAt(0) + (user?.lastName ?? "").charAt(0)) || "·").toUpperCase();
  const waiterName = order?.waiterName ?? summary?.waiterName ?? null;
  const openedAt = order?.openedAt ?? summary?.openedAt ?? null;
  const othersTable = Boolean(waiterName && (order?.waiterId ?? summary?.waiterId) !== user?.id);
  const context = (() => {
    if (!order && !summary) return ["Free", seats ? `${seats} seats` : null].filter(Boolean).join(" · ");
    const who = waiterName ? (othersTable ? `${waiterName}’s table` : waiterName) : null;
    return othersTable ? [who, openFor(openedAt, now)].filter(Boolean).join(" · ") : [openFor(openedAt, now), who].filter(Boolean).join(" · ");
  })();

  const title = tableLabel ? tableTitle(tableLabel) : order?.number ? `Order ${order.number}` : "Takeaway";
  const sheetPlacement = phone ? "bottom" : "wide";

  const commonSheets = (
    <>
      {refundOpen && order && ctx ? (
        <RefundSheet
          orderId={order.id}
          bill={shortNumber(order.number) || order.id.slice(-6)}
          place={phone ? "bottom" : "middle"}
          token={ctx.token}
          branch={ctx.branchId}
          onClose={() => setRefundOpen(false)}
          onDone={() => void session.refresh()}
        />
      ) : null}
      {sheet?.kind === "item" ? (
        <ItemSheet
          placement={phone ? "bottom" : "wide"}
          item={sheet.item}
          groups={sheet.groups}
          initial={sheet.initial}
          mode={sheet.mode}
          onClose={() => setSheet(null)}
          onRemove={
            sheet.mode === "edit" && sheet.lineKey
              ? () => {
                  session.remove(sheet.lineKey as string);
                  setSheet(null);
                }
              : undefined
          }
          onDone={(r) => {
            if (sheet.mode === "add") {
              const line = session.add({ item: sheet.item, serving: r.serving, choices: r.choices, note: r.note, quantity: r.quantity, allergy: r.allergy, takeaway: r.takeaway, hold: r.hold, guest: r.guest });
              setLastAddedKey(line.key);
            } else if (sheet.lineKey) {
              session.setChoices(sheet.lineKey, r.choices, unitPriceOf(sheet.item, r.serving, r.choices));
              session.setNote(sheet.lineKey, r.note);
              session.setQuantity(sheet.lineKey, r.quantity);
              session.setFlags(sheet.lineKey, { allergy: r.allergy ?? null, takeaway: Boolean(r.takeaway), held: Boolean(r.hold), guest: r.guest ?? null });
            }
            setSheet(null);
          }}
        />
      ) : null}
      {sheet?.kind === "leave" ? (
        <Sheet
          placement={phone ? "bottom" : "middle"}
          title={`${localUnsent.reduce((s, l) => s + l.quantity, 0)} items not sent`}
          summary={order ? "They are only on this screen until you send them." : "Nothing is saved until you send. The table stays free if you leave."}
          onClose={() => setSheet(null)}
          footer={
            <>
              <Button
                tone="danger"
                onClick={() => {
                  session.discardUnsent();
                  setSheet(null);
                  onClose();
                }}
              >
                Leave without sending
              </Button>
              <span className="flex-1" />
              <Button
                tone="filled"
                disabled={session.busy !== null}
                onClick={async () => {
                  const ok = await session.send();
                  setSheet(null);
                  if (ok) onClose();
                }}
              >
                {sendLabel(session.unsentCount)}
              </Button>
            </>
          }
        />
      ) : null}
      {sheet?.kind === "void" && order ? (
        <VoidSheet
          placement={phone ? "bottom" : "wide"}
          line={sheet.line}
          tableTitle={title}
          waiterName={waiterName}
          billMinor={session.totalMinor}
          asking={!rights.canVoidLine && rights.canAskVoidLine}
          busy={session.busy === "void" || askBusy}
          error={askError ?? session.lastError}
          onClose={() => {
            session.clearError();
            setAskError(null);
            setSheet(null);
          }}
          onVoid={async (body) => {
            if (rights.canVoidLine) {
              const ok = await session.voidOne(sheet.line, body);
              if (ok) setSheet(null);
              return;
            }
            if (!ctx || !sheet.line.serverId || askBusy) return;
            setAskBusy(true);
            setAskError(null);
            const sig = JSON.stringify([order.id, sheet.line.serverId, body]);
            try {
              const r = await askToVoidLine(ctx, order.id, sheet.line.serverId, body, askAttempt.for(sig, () => askKey("void")));
              askAttempt.done();
              openAsked(r, title);
            } catch (e) {
              setAskError(refusalSentence(e) ?? (e instanceof Error && e.message ? `${e.message}. Nothing was asked.` : "That did not go through. Nothing was asked. Try again."));
            } finally {
              setAskBusy(false);
            }
          }}
        />
      ) : null}
      {sheet?.kind === "askPin" ? (
        <PinSheet
          placement={phone ? "bottom" : "wide"}
          requestId={sheet.requestId}
          summary={sheet.summary}
          facts={sheet.facts}
          onAnswered={(r) => {
            setSheet(null);
            setToast(answeredWords(r));
            asks.refetch();
            void session.refresh();
            onChanged?.();
          }}
          onLater={() => {
            setSheet(null);
            setToast("Sent to Approvals. Any supervisor can answer it there; the answer shows here.");
          }}
        />
      ) : null}
      {sheet?.kind === "actions" ? (
        <TableActionsSheet
          placement={phone ? "bottom" : "middle"}
          title={title}
          summary={[waiterName, openFor(openedAt, now), order ? formatMoney(session.totalMinor) : null].filter(Boolean).join(" · ")}
          rights={rights}
          ctx={ctx}
          orderId={order?.id ?? null}
          tableId={tableId}
          totalMinor={Math.max(0, session.totalMinor - session.paidMinor)}
          canSameAgain={canSameAgain}
          onSameAgain={() => {
            sameAgain();
            setSheet(null);
          }}
          sentLines={rights.canVoidLine || rights.canAskVoidLine ? session.lines.filter((l) => l.state === "sent" && l.serverId) : []}
          onAsked={(r) => openAsked(r, title)}
          onVoidItem={(line) => void openLine(line)}
          lines={session.lines}
          permissions={user?.permissions ?? []}
          userId={user?.id ?? null}
          waiterId={order?.waiterId ?? null}
          hasPayment={session.paidMinor > 0 || !session.paidKnown}
          initialStep={sheet.step}
          onDone={async (outcome) => {
            setSheet(null);
            setToast(outcome.message);
            await session.refresh();
            onChanged?.();
            if (outcome.leave) onClose();
          }}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet?.kind === "bill" && order ? (
        <BillSheet
          placement={phone ? "bottom" : "middle"}
          ctx={ctx}
          orderId={order.id}
          title={title}
          meta={[waiterName, `${session.lines.filter((l) => l.state === "unsent").length ? "some items not sent" : "everything sent"}`].filter(Boolean).join(" · ")}
          lines={session.lines}
          totalMinor={session.totalMinor}
          changed={Boolean(billQ.data?.changed)}
          lastVersion={billQ.data?.version ?? null}
          onSplit={rights.canSplit ? () => setSheet({ kind: "actions", step: "split" }) : undefined}
          onPrinted={() => {
            void billQ.refetch();
            if (!readOnly && !billAsked) void session.askForBill().then((ok) => ok && setBillAsked(true));
          }}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet?.kind === "soldOut" ? (
        <SoldOutItemSheet
          item={menu?.items[sheet.item.id] ?? sheet.item}
          placement={phone ? "bottom" : "middle"}
          ctx={ctx}
          canAnswer={Boolean(user?.permissions?.includes("pos:menu:availability:write"))}
          onClose={() => setSheet(null)}
          onAnswered={(words) => {
            setSheet(null);
            setToast(words);
          }}
        />
      ) : null}
      {sheet?.kind === "takeover" && summary && ctx && user?.id ? (
        <TakeOverSheet
          placement={phone ? "bottom" : "middle"}
          title={title}
          fromName={waiterName}
          onClose={() => setSheet(null)}
          onTakeOver={async (pin) => {
            await takeOverWithSupervisorPin(ctx, summary.id, pin, user.id);
            setSheet(null);
            setToast(`${title} is yours now`);
            await session.refresh();
            onChanged?.();
          }}
        />
      ) : null}
      {sheet?.kind === "orders" ? (
        <Sheet placement={sheetPlacement} title={`${session.openOrders.length} open orders on ${title}`} summary="Choose the one to show." onClose={() => setSheet(null)}>
          <div className="flex flex-col gap-kit-8">
            {session.openOrders.map((o, i) => (
              <Button
                key={o.id}
                tone={o.id === order?.id ? "filled" : "tonal"}
                onClick={() => {
                  session.selectOrder(o.id);
                  setSheet(null);
                }}
              >
                {`Order ${i + 1} · ${o.waiterName ?? "no waiter"} · ${formatMoney(o.totalMinor)}`}
              </Button>
            ))}
          </div>
        </Sheet>
      ) : null}
    </>
  );

  // T16A part 9: the guest count, asked while a free table's first order is taken (both layouts).
  const guestsBlock =
    tableId && !order && !summary && !readOnly && !paying ? (
      <div className="flex items-center justify-between gap-kit-12 pb-kit-8" data-order-guests>
        <Text variant="body">Guests</Text>
        <Stepper
          value={guests === null ? "–" : String(guests)}
          noun="guests"
          onDecrease={guests !== null && guests > 1 ? () => setGuests(guests - 1) : undefined}
          onIncrease={guests === null || guests < 500 ? () => setGuests((guests ?? 0) + 1) : undefined}
        />
      </div>
    ) : null;

  const notices = (
    <>
      {toast && !(asks.waiting.length && toast.startsWith("Sent to Approvals")) ? <Banner tone="amber" title={toast} /> : null}
      {session.heldPlan && !session.heldPlan.refusal ? (
        // T14 (review round 1): the same tone as the Floor's "Not connected" while the line is down.
        <Banner
          tone={conn.up ? "amber" : "red"}
          title={conn.up ? "Sending the held lines…" : "Not connected · held on this terminal"}
          detail="They send once when the line is back. Keep taking orders."
        />
      ) : null}
      {session.heldPlan?.refusal ? (
        <Banner tone="red" title="This held order was not sent" detail={session.heldPlan.refusal} action={{ label: "Remove it", onClick: session.discardHeld }} />
      ) : null}
      {session.checkingPayment ? <Banner tone="amber" title="Checking the payment…" detail="The answer was lost. It is asked again with the same key, so nothing is taken twice." /> : null}
      {asks.waiting.length && sheet?.kind !== "askPin" ? (
        <div data-order-asks-waiting className="flex flex-col gap-kit-8">
          {asks.waiting.map((r) => {
            const f = askFacts(r);
            const mins = Math.floor((r.waitingSeconds ?? 0) / 60);
            return (
              <Banner
                key={r.id}
                tone="amber"
                title={`Waiting for ${r.askedOf?.includes("Manager") ? "a supervisor or a manager" : "a supervisor"}: ${f[0]?.label === "Void" ? `void ${f[0].value}` : `discount ${f[0]?.value ?? ""}`}`}
                detail={[mins < 1 ? "asked just now" : `asked ${mins} min ago`, "in Approvals"].filter(Boolean).join(" · ")}
                action={{ label: "PIN here", onClick: () => openAsked(r, title) }}
              />
            );
          })}
        </div>
      ) : null}
      {orderingBlocked ? <Banner tone="amber" title={orderingBlocked.title} detail={orderingBlocked.detail} /> : null}
      {session.lastError && !sheet ? (
        <Banner tone="red" title="That did not go through" detail={session.lastError} action={{ label: "Close", onClick: session.clearError }} />
      ) : null}
      {firing ? (
        <Banner
          tone="amber"
          title={`${firing.names} ${firing.names.includes(",") ? "go" : "goes"} to the kitchen in ${Math.max(0, Math.ceil((firing.until - Date.now()) / 1000))} seconds`}
          detail={tick >= 0 ? "Undo keeps it held." : undefined}
          action={{
            label: "Undo",
            onClick: async () => {
              const f = firing;
              setFiring(null);
              const ok = await session.undo(f.fireId);
              setToast(ok ? `${f.names} held again` : "Too late to undo: it has gone to the kitchen");
            },
          }}
        />
      ) : null}
      {session.sendReport ? (
        <Banner
          tone="amber"
          title={`Not sent: ${session.sendReport.skipped.map((k) => `${k.quantity} ${k.name}`).join(", ")}`}
          detail={`${sendWhy(session.sendReport.skipped)}${session.sendReport.sent > 0 ? " The rest went to the kitchen." : ""}`}
          action={{ label: "Close", onClick: session.clearSendReport }}
        />
      ) : null}
      {choiceError ? <Banner tone="amber" title="Choices not loaded" detail={choiceError} action={{ label: "Close", onClick: () => setChoiceError(null) }} /> : null}
      {session.openOrders.length > 1 ? (
        <Banner tone="amber" title={`${session.openOrders.length} open orders on this table`} detail="This screen shows one at a time." action={{ label: "Choose", onClick: () => setSheet({ kind: "orders" }) }} />
      ) : null}
    </>
  );

  // The ⋯ shows whenever the table has an order (as drawn); its sheet lists what this role may do.
  const showActions = rights.canTableActions || canSameAgain || Boolean(order);
  const closedCard =
    closed && order ? (
      <div data-order-closed>
        <Card padding="roomy" label={order.status === "CLOSED" ? "Paid" : "Cancelled"}>
            <div className="flex flex-col gap-kit-8">
              <Text variant="h" as="h2">{order.status === "CLOSED" ? "This bill is paid" : "This order was cancelled"}</Text>
              <Text variant="body" tone="muted">{order.status === "CLOSED" ? "Nothing more can be added. Its receipt is under Receipts." : "Nothing more can be added. Who cancelled it and why are saved."}</Text>
              {/* J1 (line 8): the server lists REFUND for this order, and /api/auth/me holds the right in this branch. */}
              {serverActions?.includes("REFUND") && (user?.permissions ?? []).includes("pos:refund:create") ? (
                <Button tone="tonal" icon="lock" data-action="REFUND" onClick={() => setRefundOpen(true)}>
                  Refund
                </Button>
              ) : null}
            </div>
          </Card>
      </div>
    ) : null;

  const payPane =
    paying && order ? (
      <PayPane
        title={title}
        totalMinor={Math.max(0, session.totalMinor - session.paidMinor)}
        paidMinor={session.paidMinor}
        ready={session.paidKnown}
        tillOpen={tillQ.isSuccess ? tillQ.data : tillQ.isError ? false : null}
        busy={session.busy === "pay"}
        error={session.lastError}
        onPay={session.pay}
        onDone={() => {
          setPaying(false);
          onClose();
        }}
        onReference={async (p) => {
          if (!ctx) return null;
          // One code is one payment: the key follows the order and the code, so a resend is answered as the first.
          const r = await payByReference(ctx, order.id, p, stableKey("ref", order.id, p.reference));
          // The last part settles the bill: keep the pay pane on screen for the paid state (a refresh
          // would drop the now-closed order from the session); refresh after a part payment only.
          if (!r.autoSettled) await Promise.all([session.refresh(), payExtrasQ.refetch()]);
          onChanged?.();
          return r;
        }}
        shares={shares}
        billTotalMinor={session.totalMinor}
        printedMinor={billQ.data?.printed && billQ.data.changed ? toMinor(billQ.data.printedTotal) : null}
        printedVersion={billQ.data?.printed ? billQ.data.version : null}
        changedWords={billQ.data?.printed && billQ.data.changed ? changedWords(billQ.data.printedAt ?? null, billQ.data.printedTotal ?? null, session.lines) : null}
        onPrintReceipt={
          ctx
            ? async () => {
                try {
                  await printReceiptOnServer(ctx, order.id, printKey("receipt", order.id));
                  return "The receipt went to the receipt printer’s queue.";
                } catch (e) {
                  const code = e && typeof e === "object" && "details" in e ? (e as { details?: { code?: string } }).details?.code : null;
                  return code === "NOT_PAID" ? "This bill is not paid yet, so there is no receipt." : e instanceof Error && e.message ? `${e.message}. Nothing was printed.` : "That did not go through. Nothing was printed.";
                }
              }
            : undefined
        }
        loadReceipt={() => (ctx ? receiptOf(ctx, order.id).catch(() => null) : Promise.resolve(null))}
        onPaid={() => setPaidDone(true)}
        serviceChargeMinor={payExtrasQ.data?.serviceChargeMinor ?? 0}
        serviceChargePct={payExtrasQ.data?.serviceChargePct ?? null}
        tipsOn={payExtrasQ.data?.tipsOn ?? false}
        onTip={async (p) => {
          if (!ctx) return false;
          await addTip(ctx, order.id, { amount: String(Math.trunc(p.amountMinor / 100)), method: p.method === "CASH" || p.method === "CARD" || p.method === "MOMO" ? p.method : "CASH" });
          return true;
        }}
        pending={payExtrasQ.data?.pending ?? []}
        paidParts={payExtrasQ.data?.paid ?? []}
        onPrintAgain={rights.canRequestBill ? () => void printBill() : undefined}
        onPending={async (p) => {
          if (!ctx) return false;
          await payPending(ctx, order.id, { amount: String(Math.trunc(p.amountMinor / 100)), ...(p.payerPhone ? { payerPhone: p.payerPhone } : {}) });
          await payExtrasQ.refetch();
          onChanged?.();
          return true;
        }}
        onConfirmPending={async (id, reference) => {
          if (!ctx) return false;
          await confirmPending(ctx, id, reference);
          // The last part settles the bill: keep the pay pane for the paid state (as T8 does for a code).
          const amount = payExtrasQ.data?.pending.find((x) => x.id === id)?.amountMinor ?? 0;
          if (amount < session.totalMinor - session.paidMinor) await Promise.all([payExtrasQ.refetch(), session.refresh()]);
          onChanged?.();
          return true;
        }}
        onCancelPending={(user?.permissions ?? []).includes("pos:payment:cancel") ? async (id, reason) => {
          if (!ctx) return false;
          await cancelPending(ctx, id, reason);
          await Promise.all([payExtrasQ.refetch(), session.refresh()]);
          onChanged?.();
          return true;
        } : undefined}
        onPendingToCash={async (id, reason) => {
          if (!ctx) return false;
          await changeMethod(ctx, id, { method: "CASH", reason });
          // The last part settles the bill: keep the pay pane for the paid state (as T8 does for a code).
          const amount = payExtrasQ.data?.pending.find((x) => x.id === id)?.amountMinor ?? 0;
          if (amount < session.totalMinor - session.paidMinor) await Promise.all([payExtrasQ.refetch(), session.refresh()]);
          onChanged?.();
          return true;
        }}
      />
    ) : null;

  // Kitchen tickets carry no prices. Price each line from the menu, and show those prices only
  // when they add up exactly to the order's own total; otherwise they stay blank.
  const pricedLines = useMemo(() => {
    if (!summary || !menu || !session.lines.some((l) => l.priceKnown === false)) return session.lines;
    const priced = session.lines.map((l) => {
      const item = menu.items[l.menuItemId];
      const serving = item?.servings.find((sv) => sv.id === l.servingId);
      const unit = serving ? serving.priceMinor : item?.priceMinor;
      return unit === undefined ? null : { ...l, unitMinor: unit, lineMinor: unit * l.quantity, priceKnown: true };
    });
    if (priced.some((l) => l === null)) return session.lines;
    const sum = priced.reduce((acc, l) => (l && l.state !== "voided" ? acc + l.lineMinor : acc), 0);
    return sum === summary.totalMinor ? (priced as OrderLineModel[]) : session.lines;
  }, [menu, session.lines, summary]);
  // A line not sent whose item has since sold out cannot go: red, with Remove (T5, from the menu poll).
  const shownLines = useMemo(
    () =>
      pricedLines.map((l) =>
        l.state === "unsent" && l.serverId && session.refusedIds.has(l.serverId)
          ? { ...l, unsendable: true, noStock: true }
          : l.state === "unsent" && (l.unsendable || menu?.items[l.menuItemId]?.availability.state === "soldOut")
            ? { ...l, unsendable: true, soldOutAt: menu?.items[l.menuItemId] ? soldSince(menu.items[l.menuItemId]) : undefined }
            : l,
      ),
    [menu, pricedLines, session.refusedIds],
  );  // What Send can actually send, and the total without lines that cannot go.
  const blocked = shownLines.filter((l) => l.state === "unsent" && l.unsendable);
  const heldOnServer = shownLines.filter((l) => l.state === "unsent" && l.serverId && (l.held || l.fireAt) && !l.unsendable);
  const sendableCount = session.unsentCount - blocked.reduce((n, l) => n + l.quantity, 0) - heldOnServer.reduce((n, l) => n + l.quantity, 0);
  const shownTotal = session.totalMinor - blocked.filter((l) => !l.serverId).reduce((n, l) => n + l.lineMinor, 0);
  const viewSession = useMemo(() => ({ ...session, unsentCount: sendableCount, totalMinor: shownTotal }), [session, sendableCount, shownTotal]);


  if (phone && frame === "touch") {
    return (
      <PhoneOrderScreen
        closedCard={closedCard}
        payTitle={paidDone ? "Paid · receipt" : "Take payment"}
        title={title}
        context={context}
        menu={menu}
        menuStatus={menuQ.status}
        nav={nav}
        onNav={setNav}
        session={viewSession}
        rights={rights}
        readOnly={readOnly}
        othersName={othersTable ? waiterName : null}
        filled={filled}
        armedQty={armedQty}
        onArm={setArmedQty}
        onPick={pick}
        mixer={mixer}
        onMixer={chooseMixer}
        onLine={openLine}
        onFire={readOnly || !rights.canOrder ? undefined : () => void doFire()}
        onBack={back}
        onSend={doSend}
        onPrintBill={printBill}
        onTakePayment={() => setPaying(true)}
        onMore={() => setSheet({ kind: "actions" })}
        showMore={showActions && !readOnly}
        onSameAgain={sameAgain}
        canSameAgain={canSameAgain}
        payPane={payPane}
        sheets={commonSheets}
        notices={notices}
        guests={guestsBlock}
      />
    );
  }

  const loading = menuQ.isLoading || session.status === "loading";

  const menuSide = payPane ? (
    payPane
  ) : closed && order ? (
    <div className="flex flex-1 items-center justify-center p-kit-24">
      <div className="w-kit-sheet-mid">
        {closedCard}
      </div>
    </div>
  ) : reservation && !order && !summary && session.status === "ready" ? (
    <div className="flex flex-1 items-center justify-center p-kit-24" data-order-reserved>
      <div className="w-kit-sheet-mid">
        <Card padding="roomy" label={reservation.title}>
          <div className="flex flex-col gap-kit-12">
            <Text variant="h" as="h2">{reservation.title}</Text>
            <Text variant="body" tone="muted">{reservation.detail}</Text>
            <Button
              tone="filled"
              disabled={seating || Boolean(orderingBlocked)}
              onClick={async () => {
                setSeating(true);
                const ok = await reservation.onSeat();
                setSeating(false);
                if (ok) await session.refresh();
              }}
            >
              {seating ? "Seating…" : "Seat them here"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  ) : readOnly ? (
    <div className="flex flex-1 items-center justify-center p-kit-24" data-order-other>
      <div className="w-kit-sheet-side">
        <Card padding="roomy" label={`This is ${waiterName ?? "another waiter"}’s table`}>
          <div className="flex flex-col gap-kit-12">
            <span className="flex h-kit-bubble w-kit-bubble items-center justify-center rounded-kit-full bg-kit-tonal text-kit-primary" aria-hidden="true">
              <KitIcon name="lock" />
            </span>
            <Text variant="h" as="h2">{`This is ${waiterName ?? "another waiter"}’s table`}</Text>
            <Text variant="body" tone="muted">You can see the order. To add or change items, the table has to be yours.</Text>
            {/* J1 (D12): a waiter whose Send was refused because the other waiter opened the table first
                is told that his tapped lines did not go, not left with an empty order. */}
            {session.notSentHere ? (
              <Banner
                tone="red"
                title={`Your ${session.notSentHere === 1 ? "line was" : `${session.notSentHere} lines were`} not sent`}
                detail={`${waiterName ?? "Another waiter"} opened this table first. Take it over, or ask ${waiterName ?? "them"} to add ${session.notSentHere === 1 ? "it" : "them"}.`}
              />
            ) : null}
            <ActionTile icon="lock" title="Take it over" line="Needs a supervisor PIN" onClick={() => setSheet({ kind: "takeover" })} />
          </div>
        </Card>
      </div>
    </div>
  ) : loading || !menu || !nav ? (
    <div className="flex flex-1 items-center justify-center p-kit-24">
      <Text variant="sup" tone="muted">{menuQ.isError || session.status === "error" ? "The menu or the order did not load. Go back and tap the table again." : "Opening the menu…"}</Text>
    </div>
  ) : (
    <div className="flex min-h-kit-0 min-w-kit-0 flex-1 flex-col">
      <div className="flex flex-col gap-kit-8 px-kit-24 pt-kit-16 empty:hidden">{notices}</div>
      <MenuPane
        menu={menu}
        nav={nav}
        onNav={(n) => setNav(n)}
        onPick={pick}
        armedQty={armedQty}
        onArm={setArmedQty}
        mixer={mixer}
        onMixer={chooseMixer}
        searching={searching}
        query={query}
        onQuery={setQuery}
        onCloseSearch={() => {
          setSearching(false);
          setQuery("");
        }}
        density={frame === "laptop" ? "laptop" : "touch"}
        inlineSearch={frame === "laptop" && !searching}
        disabled={!rights.canOrder}
      />
    </div>
  );

  const panel = (
    <OrderPanel
      title={paying ? "Bill" : "Order"}
      lines={shownLines}
      count={session.count}
      totalMinor={readOnly && summary ? summary.totalMinor : shownTotal}
      discountMinor={order?.discountMinor ?? 0}
      unsentCount={sendableCount}
      filled={filled}
      busy={session.busy}
      linesHidden={readOnly && session.lines.length === 0}
      onLine={readOnly ? undefined : openLine}
      onRemove={readOnly ? undefined : (l) => session.remove(l.key)}
      onFire={readOnly || !rights.canOrder ? undefined : () => void doFire()}
      onSend={doSend}
      onPrintBill={printBill}
      // A paid bill offers no Print bill (Pay-Paid finding); the receipt is on the pay pane. T14: nor
      // does a changed bill while paying: the banner prints its next version (one print button).
      printAllowed={rights.canRequestBill && !paidDone && !(paying && billQ.data?.changed)}
      onTakePayment={() => setPaying(true)}
      onMore={showActions && !readOnly && !paying && frame !== "laptop" ? () => setSheet({ kind: "actions" }) : undefined}
      onSameAgain={sameAgain}
      canSameAgain={canSameAgain && !paying}
      sentTappable={(rights.canVoidLine || rights.canAskVoidLine) && !paying}
      billMode={paying}
      notice={guestsBlock ? <div className="px-kit-16 pt-kit-8">{guestsBlock}</div> : undefined}
    />
  );

  return (
    <div
      className={["flex flex-col bg-kit-canvas font-kit", frame === "laptop" ? "fixed inset-x-kit-0 bottom-kit-0 top-kit-app-bar z-40" : "fixed inset-kit-0 z-50"].join(" ")}
      style={frame === "laptop" && barBottom !== null ? { top: barBottom } : undefined}
      data-order-screen
      data-order-role={role}
      data-order-table={tableId}
    >
      {frame === "laptop" ? (
        <div className="flex h-kit-row flex-none items-center gap-kit-12 bg-kit-card px-kit-32 shadow-kit-panel-bottom" data-order-laptop-bar>
          <Button tone="text" size="laptop" onClick={back}>
            {`${trail ?? "Floor"} ›`}
          </Button>
          <Text variant="row" as="h1">{title}</Text>
          {order && !closed ? <Pill tone="brand">{order.status === "READY" ? "Ready" : "Open"}</Pill> : null}
          <Text variant="sup" tone="muted">{context}</Text>
          <span className="flex-1" />
          {rights.canTableActions && order && !readOnly ? (
            <>
              {tableId && rights.canMoveTable ? (
                <Button tone="tonal" size="laptop" data-action="TRANSFER_TABLE" onClick={() => setSheet({ kind: "actions", step: "move" })}>
                  Move table
                </Button>
              ) : null}
              {rights.canSplit ? (
                <Button tone="tonal" size="laptop" data-action="SPLIT" onClick={() => setSheet({ kind: "actions", step: "split" })}>
                  Split bill
                </Button>
              ) : null}
              {(rights.canDiscount || rights.canAskDiscount) && session.paidKnown && session.paidMinor === 0 ? (
                <Button tone="tonal" size="laptop" data-action={rights.canAskDiscount ? "REQUEST_DISCOUNT" : "DISCOUNT"} onClick={() => setSheet({ kind: "actions", step: "discount" })}>
                  Discount
                </Button>
              ) : null}
            </>
          ) : null}
          {showActions && !readOnly ? <SquareAction icon="more" label="More for this table" tone="tonal" onClick={() => setSheet({ kind: "actions" })} /> : null}
        </div>
      ) : (
        <OrderHeader
          backLabel={paying ? title : "Floor"}
          onBack={back}
          title={paying ? (paidDone ? "Paid · receipt" : "Take payment") : title}
          context={paying ? [title, waiterName ? `served by ${waiterName}` : null].filter(Boolean).join(" · ") : context}
          searchLabel="Search the whole menu"
          hideSearch={readOnly || paying}
          onSearch={() => setSearching(true)}
          initials={initials}
          personName={personName}
        />
      )}
      <div className="flex min-h-kit-0 flex-1">
        {menuSide}
        {panel}
      </div>
      {commonSheets}
    </div>
  );
}

/** Why Send left lines behind, in the words of 02 section 5. */
function sendWhy(skipped: ReadonlyArray<{ reason: string }>): string {
  if (skipped.every((k) => k.reason === "NO_STOCK")) return "Not enough in stock to make it.";
  if (skipped.some((k) => k.reason === "NOT_ENOUGH_LEFT" || k.reason === "NO_STOCK")) return "Sold out or not enough left.";
  return "Sold out.";
}
