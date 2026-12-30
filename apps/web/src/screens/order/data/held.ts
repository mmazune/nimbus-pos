/**
 * Orders held on this terminal when the line drops (drawings Offline-Held,
 * Offline-Held-Phone).
 *
 * When Send cannot reach the API, the order is not lost: its plan is kept in this terminal's
 * storage, per person and per branch: open the order (one key), add each line (one key each,
 * the same body, and the time it was taken), send (one key). When the line is back the plan is
 * sent again, step by step, with the same keys and bodies. T13 answers a resent key as it did
 * the first time, so a step that had landed before the line dropped is not done twice: one
 * order, one ticket. A step the server refuses (the day is closed, an item sold out, the time
 * is too old) stops that plan and says why; the person removes it or keeps it.
 *
 * Nothing here holds a PIN, a token or a payment. Another person signed in on this terminal
 * never sends someone else's held order.
 */
import { ApiError } from "@/lib/api/client";

import { addLine, createOrder, findOpenOrders, sendOrder, serverCode, type OrderLineModel, type SendReport } from "./order";

type Ctx = { token: string; branchId: string };

export type HeldLine = { localKey: string; idemKey: string; takenAt: string; line: OrderLineModel; savedId?: string | null; soldOut?: boolean };

export type HeldPlan = {
  id: string;
  userId: string;
  branchId: string;
  tableId: string;
  tableLabel: string;
  orderId: string | null;
  openKey: string;
  lines: HeldLine[];
  sendKey: string;
  sent?: boolean;
  since: string;
  refusal?: string | null;
  /** T16A part 9: how many guests, said when the table opens; sent with the open. */
  guestCount?: number | null;
};

const PREFIX = "nimbus.held.v1";
const EVENT = "nimbus-held-changed";

function storeKey(branchId: string, userId: string) {
  return `${PREFIX}.${branchId}.${userId}`;
}

function newKey(what: string) {
  const r = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  return `t14:${what}:${r}`;
}

export function readHeld(branchId: string | null | undefined, userId: string | null | undefined): HeldPlan[] {
  if (!branchId || !userId || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storeKey(branchId, userId));
    const rows = raw ? (JSON.parse(raw) as HeldPlan[]) : [];
    return Array.isArray(rows) ? rows.filter((p) => p.userId === userId && p.branchId === branchId) : [];
  } catch {
    return [];
  }
}

function writeHeld(branchId: string, userId: string, rows: HeldPlan[]) {
  try {
    if (rows.length) window.localStorage.setItem(storeKey(branchId, userId), JSON.stringify(rows));
    else window.localStorage.removeItem(storeKey(branchId, userId));
  } catch {
    /* storage full or blocked: the plan stays in memory for this screen only */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function onHeldChange(fn: () => void): () => void {
  const storage = (e: StorageEvent) => {
    if (e.key?.startsWith(PREFIX)) fn();
  };
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", storage);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener("storage", storage);
  };
}

export function heldFor(branchId: string | null | undefined, userId: string | null | undefined, tableId: string | null): HeldPlan | null {
  if (!tableId) return null;
  return readHeld(branchId, userId).find((p) => p.tableId === tableId) ?? null;
}

export function savePlan(plan: HeldPlan) {
  const rows = readHeld(plan.branchId, plan.userId).filter((p) => p.id !== plan.id);
  writeHeld(plan.branchId, plan.userId, [...rows, plan]);
}

export function dropPlan(plan: Pick<HeldPlan, "id" | "branchId" | "userId">) {
  writeHeld(plan.branchId, plan.userId, readHeld(plan.branchId, plan.userId).filter((p) => p.id !== plan.id));
}

/**
 * A plan for this Send: a plan already waiting for the table keeps its keys, and lines added
 * since are appended with keys of their own. Lines are snapshotted: what was tapped is what is sent.
 */
export function planFor(args: {
  existing: HeldPlan | null;
  userId: string;
  branchId: string;
  tableId: string;
  tableLabel: string;
  orderId: string | null;
  lines: OrderLineModel[];
  now?: Date;
  guestCount?: number | null;
}): HeldPlan {
  const at = (args.now ?? new Date()).toISOString();
  const base: HeldPlan = args.existing ?? {
    id: newKey("held"),
    userId: args.userId,
    branchId: args.branchId,
    tableId: args.tableId,
    tableLabel: args.tableLabel,
    orderId: args.orderId,
    openKey: newKey("open"),
    lines: [],
    sendKey: newKey("send"),
    since: at,
  };
  const known = new Set(base.lines.map((l) => l.localKey));
  const added = args.lines.filter((l) => !l.serverId && !known.has(l.key)).map((line) => ({ localKey: line.key, idemKey: newKey("add"), takenAt: at, line }));
  // New lines after a finished send need a send of their own.
  const sendKey = added.length && base.sent ? newKey("send") : base.sendKey;
  return { ...base, orderId: base.orderId ?? args.orderId, lines: [...base.lines, ...added], sendKey, sent: added.length ? false : base.sent, refusal: null, guestCount: base.guestCount ?? args.guestCount ?? null };
}

/** The line dropped (no answer, a timeout): the step may or may not have landed. */
export function lineDropped(e: unknown): boolean {
  if (e instanceof ApiError) return e.status === 0 || e.code === "NETWORK_ERROR" || e.code === "REQUEST_TIMEOUT" || e.status === 502 || e.status === 503 || e.status === 504;
  return e instanceof TypeError;
}

const REFUSAL_WORDS: Record<string, string> = {
  DAY_CLOSED: "The day was closed while this order was held. A manager opens the next day, then send it again.",
  ITEM_SOLD_OUT: "An item sold out while this order was held.",
  TAKEN_AT_OUT_OF_RANGE: "This order was held too long (over 12 hours) to send with its own time.",
  IDEMPOTENCY_KEY_PAYLOAD_MISMATCH: "This held order changed after it was first sent. Remove it and take it again.",
  SHIFT_NOT_OPEN: "Your shift is not open. Start your shift, then send it again.",
};

export function refusalWords(e: unknown): string {
  const code = serverCode(e) ?? (e instanceof ApiError ? e.code : null);
  if (code && REFUSAL_WORDS[code]) return REFUSAL_WORDS[code];
  return e instanceof Error && e.message ? `${e.message}.` : "The server refused it.";
}

export type ReplayResult = { done: true; orderId: string; soldOut: string[]; report: SendReport | null } | { done: false; dropped: true; plan: HeldPlan } | { done: false; dropped: false; plan: HeldPlan; refusal: string };

/**
 * Send a plan, step by step, with its own keys and bodies. Saves progress after each step, so a
 * plan stopped half way continues from where it stopped (a resent step is answered as before).
 */
export async function replayPlan(
  ctx: Ctx,
  input: HeldPlan,
  onSaved?: (localKey: string, serverId: string | null) => void,
  opts: { persist?: boolean; onOrder?: (orderId: string) => void; /** Send even with no new line (saved lines not sent yet). */ alsoSend?: boolean } = {},
): Promise<ReplayResult> {
  let plan = { ...input, lines: input.lines.map((l) => ({ ...l })) };
  // A live Send keeps its plan in memory; it is written to the terminal only when the line drops.
  const keep = (p: HeldPlan) => {
    if (opts.persist !== false) savePlan(p);
  };
  try {
    if (!plan.orderId) {
      // T14 (decision 14): the screen had no order for this table. If one is open on it now, the API would
      // open a second. Decided by who holds it, never by comparing this terminal's clock with the server's:
      // one open order held by this person is theirs (a lost answer to their own open, or a table the
      // screen had not read yet) and the lines go there; anyone else's stops the plan with words, so no
      // line lands on another person's bill.
      const open = await findOpenOrders(ctx, plan.tableId);
      if (open.length) {
        const mine = open.length === 1 && open[0].waiterId === plan.userId ? open[0] : null;
        if (!mine) {
          const who = open.length === 1 && open[0].waiterName ? `${open[0].waiterName} opened ${plan.tableLabel || "this table"}` : `${plan.tableLabel || "This table"} was opened`;
          plan = { ...plan, refusal: `${who} on another terminal while this order was held. Open the table and take these lines there.` };
          savePlan(plan);
          return { done: false, dropped: false, plan, refusal: plan.refusal as string };
        }
        plan = { ...plan, orderId: mine.id };
        opts.onOrder?.(mine.id);
        keep(plan);
      }
    }
    if (!plan.orderId) {
      const created = await createOrder(ctx, plan.tableId, plan.openKey, plan.guestCount ?? null);
      plan = { ...plan, orderId: created.id };
      opts.onOrder?.(created.id);
      keep(plan);
    }
    for (const l of plan.lines) {
      if (l.savedId || l.soldOut) continue;
      try {
        const saved = await addLine(ctx, plan.orderId as string, l.line, l.idemKey, l.takenAt);
        l.savedId = saved.serverId;
      } catch (e) {
        // As on a live Send, a sold-out item stays behind and the rest still go (T2: never all or nothing).
        if (serverCode(e) !== "ITEM_SOLD_OUT") throw e;
        l.soldOut = true;
      }
      keep(plan);
      onSaved?.(l.localKey, l.savedId ?? null);
    }
    const report = !plan.sent && (plan.lines.some((l) => l.savedId) || opts.alsoSend) ? await sendOrder(ctx, plan.orderId as string, plan.sendKey) : null;
    if (opts.persist !== false || readHeld(plan.branchId, plan.userId).some((p) => p.id === plan.id)) dropPlan(plan);
    return { done: true, orderId: plan.orderId as string, soldOut: plan.lines.filter((l) => l.soldOut).map((l) => l.line.name), report };
  } catch (e) {
    if (lineDropped(e)) {
      savePlan(plan);
      return { done: false, dropped: true, plan };
    }
    const refusal = refusalWords(e);
    plan = { ...plan, refusal };
    savePlan(plan);
    return { done: false, dropped: false, plan, refusal };
  }
}
