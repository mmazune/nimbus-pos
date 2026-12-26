/** Shapes of the answers the back office reads (T2, T6 and the dashboards), as captured on the demo venue. */
export type DashManager = {
  today: { grossSales: string; netSales: string; taxTotal: string; orderCount: number; avgOrderValue: string };
  openOrders: number;
  calculatedAt: string;
};
export type TodaySummary = {
  date: string;
  grossSales: string;
  discountTotal: string;
  refundsTotal: string;
  paymentMix: { cash: string; card: string; momo: string };
  openOrders: number;
  closedOrders: number;
  calculatedAt: string;
};
export type ApprovalRequest = {
  id: string;
  kind: "REFUND" | "TILL_VARIANCE" | string;
  status: "PENDING" | "APPROVED" | "DECLINED" | "CANCELLED" | string;
  level: string;
  subjectType: string;
  subjectId: string;
  summary: string;
  amount: string | null;
  requestedById: string;
  requestedAt: string;
  decidedAt?: string | null;
  climbsAt?: string | null;
  askedOf?: string[];
  waitingSeconds?: number;
  note?: string | null;
  payload?: Record<string, unknown> | null;
  requestedBy?: { firstName?: string | null; lastName?: string | null; displayName?: string | null } | null;
  decidedBy?: { firstName?: string | null; lastName?: string | null; displayName?: string | null } | null;
};
export type Page<T> = { data: T[]; total: number };
export type ToBuy = { storeId: string; lines: Array<{ inventoryItemId: string; name?: string; onHand: number; minimum: number; fillTo: number; need: number; amount: number; unit?: string }> };
export type Unavailable = { items?: Array<{ menuItemId: string; name: string; station?: string; availability: { state: string; since?: string | null; byUserId?: string | null } }> };
export type StoreRequest = {
  id: string;
  number?: string | null;
  status: string;
  toStoreId: string;
  createdAt: string;
  transitLoss?: { value?: string; lines?: unknown[] } | null;
  lines?: Array<{ inventoryItemId: string; name?: string; requested?: number; issued?: number; received?: number; unit?: string }>;
};
