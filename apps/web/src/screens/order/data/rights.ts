/**
 * What a role may do on the order screen. Rights decide the buttons, never the
 * screen (R1). Each right is read from the session's permission list; the one
 * filled button follows R5 and takes payment from the role, because a supervisor
 * does not take payment by default (owner default 2, `01-decisions.md`) even when
 * the token could close an order.
 */
export type OrderRole = "waiter" | "cashier" | "supervisor" | "manager";

export type OrderRights = {
  role: OrderRole;
  /** Add, change and remove lines; Send. */
  canOrder: boolean;
  /** Void one sent line (`pos:order:item:void`, E1). */
  canVoidLine: boolean;
  /** T14: ask a supervisor to void one sent line (`REQUEST_VOID_LINE`, T13 phase 1). Never beside canVoidLine. */
  canAskVoidLine: boolean;
  /** T14: ask a supervisor for a discount (`REQUEST_DISCOUNT`). Where both come back, the button asks. */
  canAskDiscount: boolean;
  /** Take payment (R5: cashier and manager). */
  canPay: boolean;
  /** Ask for the bill (`request-bill`). */
  canRequestBill: boolean;
  /** Read another waiter's order lines. A waiter cannot (the API refuses). */
  canReadOthers: boolean;
  /** The table actions sheet (supervisor, manager). */
  canTableActions: boolean;
  canDiscount: boolean;
  canVoidOrder: boolean;
  /** Read posted payments: "to pay" and the payment safety gate. */
  canReadPayments: boolean;
  /** Set a table's status (free an empty table a move or join left occupied). */
  canSetTableStatus: boolean;
  /** T2 tables and people: move a table, join and split again, move a line, split the bill. */
  canMoveTable: boolean;
  canJoin: boolean;
  canMoveLine: boolean;
  canSplit: boolean;
  /** Give a table to another waiter (supervisor, manager). */
  canChangeWaiter: boolean;
  /** Offer one's own table to a colleague, who accepts on their screen (a waiter). */
  canHandover: boolean;
};

export function rightsFor(role: OrderRole, permissions: readonly string[]): OrderRights {
  const has = (p: string) => permissions.includes(p);
  const lead = role === "supervisor" || role === "manager";
  return {
    role,
    canOrder: has("pos:orders:write"),
    canVoidLine: has("pos:order:item:void"),
    // Asking follows the server's list for each order (allowedActions); before an order there is nothing to ask.
    canAskVoidLine: false,
    canAskDiscount: false,
    canPay: (role === "cashier" || role === "manager") && has("pos:orders:close"),
    canRequestBill: has("pos:orders:write"),
    canReadOthers: role !== "waiter",
    canTableActions: lead,
    canDiscount: lead && has("pos:discount:request"),
    canVoidOrder: lead && has("pos:orders:void"),
    canReadPayments: role !== "waiter" && has("pos:payment:read"),
    canSetTableStatus: lead && has("pos:table:write"),
    canMoveTable: has("pos:order:transfer"),
    canJoin: has("pos:order:merge"),
    canMoveLine: has("pos:order:move-items"),
    canSplit: has("pos:order:split"),
    canChangeWaiter: lead && has("pos:order:transfer"),
    canHandover: role === "waiter" && has("pos:orders:write"),
  };
}

/** The order actions the server answers on `GET /api/pos/orders/:id` (T6 `allowedActions`). */
export type OrderAction =
  | "ADD_ITEMS" | "SEND" | "PRINT_BILL" | "MARK_SERVED" | "TAKE_PAYMENT" | "CLOSE" | "VOID_ORDER" | "VOID_LINE"
  | "DISCOUNT" | "APPROVE_DISCOUNT" | "SPLIT" | "MERGE" | "MOVE_ITEMS" | "TRANSFER_TABLE" | "REFUND"
  | "REQUEST_VOID_LINE" | "REQUEST_DISCOUNT";

/**
 * T8: once an order exists, every order button takes its shown or hidden state from the server's
 * `allowedActions` for this person and this order, never from the role (T6 D13). The role still
 * picks the layout (the lead's sheet, the filled button), not what may be done.
 *
 * Buttons the list does not name (T8 decisions 3–5):
 * - before the first line there is no order and so no list: ordering follows `pos:orders:write`
 *   and nothing else is offered;
 * - Change waiter is the transfer route (`TRANSFER_TABLE`), shown to supervisor and manager only;
 * - Hand over is the waiter's own `ADD_ITEMS`; table status is the table's key, not the order's.
 */
export function withAllowedActions(rights: OrderRights, actions: readonly string[] | null | undefined): OrderRights {
  if (!actions) {
    return {
      ...rights,
      canVoidLine: false,
      canPay: false,
      canRequestBill: false,
      canDiscount: false,
      canAskVoidLine: false,
      canAskDiscount: false,
      canVoidOrder: false,
      canMoveTable: false,
      canJoin: false,
      canMoveLine: false,
      canSplit: false,
      canChangeWaiter: false,
      canHandover: false,
    };
  }
  const has = (a: OrderAction) => actions.includes(a);
  const lead = rights.role === "supervisor" || rights.role === "manager";
  return {
    ...rights,
    canOrder: rights.canOrder && has("ADD_ITEMS"),
    canVoidLine: has("VOID_LINE"),
    canPay: has("TAKE_PAYMENT") && has("CLOSE"),
    canRequestBill: has("PRINT_BILL"),
    // T14: a waiter or cashier may hold both DISCOUNT (the older direct request) and REQUEST_DISCOUNT;
    // T13's note says one Discount button that asks, so REQUEST_DISCOUNT wins.
    canDiscount: has("DISCOUNT") && !has("REQUEST_DISCOUNT"),
    canAskDiscount: has("REQUEST_DISCOUNT"),
    canAskVoidLine: has("REQUEST_VOID_LINE") && !has("VOID_LINE"),
    canVoidOrder: has("VOID_ORDER"),
    canMoveTable: has("TRANSFER_TABLE"),
    canJoin: has("MERGE"),
    canMoveLine: has("MOVE_ITEMS"),
    canSplit: has("SPLIT"),
    canChangeWaiter: lead && has("TRANSFER_TABLE"),
    canHandover: rights.role === "waiter" && has("ADD_ITEMS"),
  };
}

/** The `data-action` name each shown order button carries, for the rights test (Done-when 2). */
export const BUTTON_ACTION = {
  moveTable: "TRANSFER_TABLE",
  join: "MERGE",
  unjoin: "MERGE",
  moveLine: "MOVE_ITEMS",
  split: "SPLIT",
  changeWaiter: "TRANSFER_TABLE",
  handover: "ADD_ITEMS",
  discount: "DISCOUNT",
  voidLine: "VOID_LINE",
  askVoidLine: "REQUEST_VOID_LINE",
  askDiscount: "REQUEST_DISCOUNT",
  voidOrder: "VOID_ORDER",
  pay: "TAKE_PAYMENT",
  printBill: "PRINT_BILL",
  send: "SEND",
} as const;

export type FilledAction = "send" | "printBill" | "takePayment" | "none";

/** R5: Send when there are unsent lines; otherwise Print bill (waiter, supervisor) or Take payment (cashier, manager). */
export function filledAction(rights: OrderRights, unsentCount: number, hasSentLines: boolean, readOnly: boolean): FilledAction {
  // Another waiter's table or a closed bill: the server lists no PRINT_BILL for this person, so no
  // bill button shows (T8 decision 10; T3 showed a local-only Print bill on Order-Other).
  if (readOnly) return "none";
  if (unsentCount > 0 && rights.canOrder) return "send";
  if (!hasSentLines) return rights.canOrder ? "send" : "none";
  if (rights.canPay) return "takePayment";
  return rights.canRequestBill ? "printBill" : "none";
}
