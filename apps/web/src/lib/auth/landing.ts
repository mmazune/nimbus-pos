/**
 * T8 — where a person lands after signing in on a touch terminal, and the terminal's own memory.
 *
 * The station keys hold only what the terminal is (its branch and venue name) and who locked it
 * (a name and a time); never a PIN, a token or a password.
 */
import type { AuthMeResponse } from "./types";
import {
  getCashierLandingPath,
  getKitchenLandingPath,
  getManagerLandingPath,
  getSupervisorLandingPath,
  isCashierCompatible,
  isKitchenCompatible,
  isManagerCompatible,
  isSupervisorCompatible,
  isWaiterCompatible,
} from "./role";

export const STATION_BRANCH_KEY = "nimbus.stationBranchId";
export const STATION_VENUE_KEY = "nimbus.stationVenueName";
export const LOCKED_BY_KEY = "nimbus.lockedBy";

/** The store keeper (job role STOCK_MANAGER) lands on Requests (T8 phase 5). */
export function isStoreKeeper(user: AuthMeResponse | null) {
  return Boolean(user?.roles.some((r) => r.jobRole?.toUpperCase() === "STOCK_MANAGER" || r.name?.toUpperCase() === "STOCK MANAGER"));
}

export function landingFor(me: AuthMeResponse): string | null {
  if (isManagerCompatible(me)) return getManagerLandingPath();
  if (isSupervisorCompatible(me)) return getSupervisorLandingPath();
  if (isCashierCompatible(me)) return getCashierLandingPath();
  if (isWaiterCompatible(me)) return "/waiter/floor";
  if (isKitchenCompatible(me)) return getKitchenLandingPath();
  if (isStoreKeeper(me)) return "/store/requests";
  return null;
}

/** Roles that work inside a shift on a touch terminal (T6: chefs and bartenders start shifts too). */
export function worksInShifts(me: AuthMeResponse) {
  return !isManagerCompatible(me) && (isSupervisorCompatible(me) || isCashierCompatible(me) || isWaiterCompatible(me) || isKitchenCompatible(me));
}

export function roleWord(me: AuthMeResponse | null): string {
  if (!me) return "";
  if (isManagerCompatible(me)) return "Manager";
  if (isSupervisorCompatible(me)) return "Supervisor";
  if (isCashierCompatible(me)) return "Cashier";
  if (isWaiterCompatible(me)) return "Waiter";
  if (me.roles.some((r) => r.jobRole?.toUpperCase() === "BARTENDER")) return "Bartender";
  if (isKitchenCompatible(me)) return "Chef";
  if (isStoreKeeper(me)) return "Store keeper";
  return me.roles[0]?.name ?? "";
}

function read(storage: "local" | "session", key: string): string | null {
  try {
    return (storage === "local" ? window.localStorage : window.sessionStorage).getItem(key);
  } catch {
    return null;
  }
}
function write(storage: "local" | "session", key: string, value: string | null) {
  try {
    const s = storage === "local" ? window.localStorage : window.sessionStorage;
    if (value === null) s.removeItem(key);
    else s.setItem(key, value);
  } catch {
    /* storage blocked: the screen still works, it only forgets */
  }
}

export const station = {
  branchId: () => read("local", STATION_BRANCH_KEY),
  venueName: () => read("local", STATION_VENUE_KEY),
  remember: (branchId: string, venueName?: string | null) => {
    write("local", STATION_BRANCH_KEY, branchId);
    if (venueName) write("local", STATION_VENUE_KEY, venueName);
  },
  lockedBy: (): { name: string; at: string } | null => {
    const raw = read("session", LOCKED_BY_KEY);
    if (!raw) return null;
    try {
      const v = JSON.parse(raw) as { name?: unknown; at?: unknown };
      return typeof v.name === "string" && typeof v.at === "string" ? { name: v.name, at: v.at } : null;
    } catch {
      return null;
    }
  },
  setLockedBy: (name: string | null) => write("session", LOCKED_BY_KEY, name ? JSON.stringify({ name, at: new Date().toISOString() }) : null),
};

export function venueOf(me: AuthMeResponse | null, branchId: string | null) {
  const m = me?.memberships.find((x) => x.branchId === branchId) ?? me?.memberships[0];
  return m?.branchName ?? null;
}
