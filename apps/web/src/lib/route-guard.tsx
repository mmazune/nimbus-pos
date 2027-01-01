import { useRouter } from "next/router";
import { useEffect, useState, type ReactNode } from "react";

import { FrameState } from "@/components/kit/frame/FrameState";
import { en } from "@/words/en";

import { ACCOUNTING_LANDING } from "@/lib/accounting/routes";
import { useAuth } from "@/lib/auth/AuthProvider";
import { MANAGER_OPERATIONS_LANDING } from "@/lib/manager/operations-route";
import { MANAGER_STAFF_LANDING } from "@/lib/manager/staff-route";

/**
 * S0 part 6 (decision S0-D15): the one place in the browser where an address is let in. The app is
 * plain files, so what 84 pages asked of the server is decided here instead:
 *
 * 1. An address that only sends the person on (the old server redirects) is sent on from the table
 *    below, before anything of it is drawn.
 * 2. Any other address except the open ones (signing in, the lock, the kit) draws nothing of its page
 *    until the browser knows who is signed in. The built file of every such page is this quiet frame
 *    and nothing else, so no page shows, even for a moment, what its person may not see.
 * 3. Once known, the page's own shell does what it did before: it sends a signed-out person to the
 *    same sign-in page, and refuses a role in the same words. The API refuses as before.
 */

/** The old server redirects, one line each: from → to. A `?` in `to` keeps nothing of the query. */
export const REDIRECTS: Readonly<Record<string, string>> = {
  "/": "/login",
  "/accounting": "/accounting/today",
  "/cashier": "/cashier/floor",
  "/owner": "/owner/today",
  "/manager": "/manager/overview",
  "/manager/me": "/manager/more",
  "/manager/accounting": ACCOUNTING_LANDING,
  "/manager/operations": MANAGER_OPERATIONS_LANDING,
  "/manager/staff": MANAGER_STAFF_LANDING,
  "/manager/staff/onboarding": "/manager/staff/directory",
  "/manager/staff/quick-pin": "/manager/staff/directory",
  "/manager/reports/catalog": "/manager/reports",
  "/waiter": "/waiter/floor",
  "/waiter/orders": "/waiter/floor",
  "/store": "/store/requests",
};

/** The old server read one value of a key as a string; a key given twice was not one string. */
function one(q: URLSearchParams, key: string): string | undefined {
  const all = q.getAll(key);
  return all.length === 1 ? all[0] : undefined;
}

/** Built from the query the old server read (three pages), with its keys, defaults and encoding. */
export const QUERY_REDIRECTS: Readonly<Record<string, (q: URLSearchParams) => string>> = {
  // The cashier's queue retired into the Floor and Receipts; a bill or table named stays chosen.
  "/cashier/queue": (q) => {
    const keep = new URLSearchParams();
    for (const key of ["orderId", "tableId"]) {
      const v = one(q, key);
      if (v) keep.set(key, v);
    }
    const rest = keep.toString();
    return `/cashier/floor${rest ? `?${rest}` : ""}`;
  },
  // The manager's floor lives at /manager/operations/floor (a table stays chosen).
  "/manager/operations/tables": (q) => {
    const t = one(q, "tableId");
    return `/manager/operations/floor${t !== undefined ? `?tableId=${encodeURIComponent(t)}` : ""}`;
  },
  "/waiter/orders/new": (q) => {
    const t = one(q, "tableId") ?? "";
    return t ? `/waiter/floor?tableId=${encodeURIComponent(t)}` : "/waiter/floor";
  },
};

const OPEN: readonly RegExp[] = [
  /^\/$/,
  /^\/login\/?$/,
  /^\/lock\/?$/,
  /^\/owner\/sign-in\/?$/,
  /^\/owner\/forgot-password\/?$/,
  /^\/accounting\/sign-in\/?$/,
  /^\/kit\/?$/,
  /^\/404\/?$/,
];

function clean(path: string) {
  return path.length > 1 ? path.replace(/\/$/, "") : path;
}

export function sendOnTarget(path: string, search: string): string | null {
  const p = clean(path);
  const q = QUERY_REDIRECTS[p];
  if (q) return q(new URLSearchParams(search));
  return REDIRECTS[p] ?? null;
}

export function isOpen(path: string) {
  return OPEN.some((r) => r.test(path));
}

/**
 * The quiet frame a page shows until it is let in: the ground and, after 300 ms in the browser, the
 * loading part with its words (the built file holds only the ground: nothing of any page).
 */
function Quiet() {
  const [said, setSaid] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setSaid(true), 300);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <main aria-busy="true" data-guard="waiting" className="flex min-h-dvh items-center justify-center bg-kit-canvas p-kit-24 font-kit">
      {said ? <FrameState kind="loading" title={en.state.opening} /> : null}
    </main>
  );
}

export function RouteGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { isLoading } = useAuth();
  const path = router.pathname;
  // The built file (no browser yet) and the first paint read the page's own path: for a page made per
  // id the real address is only known in the browser, which the 404 hand-off settles.
  const onward = typeof window === "undefined" ? (REDIRECTS[path] ?? null) : sendOnTarget(window.location.pathname, window.location.search);
  useEffect(() => {
    if (onward) void router.replace(onward);
  }, [onward, router]);
  if (onward) return <Quiet />;
  if (isOpen(path)) return <>{children}</>;
  if (isLoading || typeof window === "undefined") return <Quiet />;
  return <>{children}</>;
}
