import { terminalSections, type KitSection } from "@/components/kit";

export type TouchRole = "waiter" | "cashier" | "supervisor" | "kitchen" | "storeKeeper";

/**
 * The sections each touch role shows today (T1 / U1 part a). The full list
 * per role lives in `kit/sections.ts` (decision R9); a section whose screen is
 * not built yet is left out here, never faked:
 * (T5 built the waiter's Ready on T2's ready list, and the kitchen and bar screen. T8 built the
 * supervisor's Team, the kitchen's Store and the store keeper's sections on T6's stock engine.)
 */
const BUILT: Record<TouchRole, readonly string[]> = {
  waiter: ["floor", "reservations", "ready", "me"],
  cashier: ["floor", "receipts", "till", "me"],
  supervisor: ["floor", "team", "reservations", "approvals", "me"],
  kitchen: ["tickets", "done", "sold-out", "store"],
  storeKeeper: ["requests", "stock", "receive", "count", "me"],
};

export function touchSections(role: TouchRole): readonly KitSection[] {
  const keep = BUILT[role];
  return terminalSections[role].filter((s) => keep.includes(s.key));
}

/** The section a path belongs to: `/cashier/floor?tableId=x` → "floor". */
/** Screens reached from a section that live at their own path (To buy is part of Stock). */
const BELONGS: Record<string, string> = { "/store/to-buy": "stock" };

export function touchSectionKey(role: TouchRole, pathname: string): string {
  if (BELONGS[pathname]) return BELONGS[pathname];
  // The longest href that matches: /kitchen/done is Done, not Tickets (/kitchen).
  const match = touchSections(role)
    .filter((s) => pathname === s.href || pathname.startsWith(`${s.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return match?.key ?? "";
}
