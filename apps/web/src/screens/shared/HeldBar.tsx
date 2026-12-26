/**
 * T14 phase 4 — "Not connected" (drawings Offline-Held, Offline-Held-Phone), and the sender of
 * orders held on this terminal.
 *
 * The line is down when the API does not answer (lib/api/client signals it on every call); while
 * it is down the API's health is asked every 5 seconds. The bar says how many orders are held
 * here and since when. When the line is back, each held order of the person signed in is sent
 * once, step by step with its own keys (screens/order/data/held.ts). A held order the server
 * refuses stays, with the reason, until the person opens the table and removes it.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { Banner } from "@/components/kit";
import { apiRequest, isLineUp, LINE_EVENT } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/AuthProvider";

import { onHeldChange, readHeld, replayPlan, type HeldPlan } from "../order/data/held";

type Ctx = { token: string; branchId: string };

function hhmm(ms: number) {
  return new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" });
}

/** Whether the API answers, and since when it does not. */
export function useLine() {
  const [state, setState] = useState<{ up: boolean; since: number | null }>(() => ({ up: isLineUp(), since: isLineUp() ? null : Date.now() }));
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ up: boolean; at: number }>).detail;
      setState((s) => (d.up ? { up: true, since: null } : { up: false, since: s.since ?? d.at }));
    };
    const offline = () => setState((s) => ({ up: false, since: s.since ?? Date.now() }));
    window.addEventListener(LINE_EVENT, on);
    window.addEventListener("offline", offline);
    return () => {
      window.removeEventListener(LINE_EVENT, on);
      window.removeEventListener("offline", offline);
    };
  }, []);
  // While down: ask the API's health every 5 seconds (any answer brings the line back).
  useEffect(() => {
    if (state.up) return;
    const t = window.setInterval(() => {
      void apiRequest("/api/health", { timeoutMs: 4_000 }).catch(() => undefined);
    }, 5_000);
    return () => window.clearInterval(t);
  }, [state.up]);
  return state;
}

/** The orders held on this terminal for the person signed in, kept fresh. */
export function useHeldPlans(): HeldPlan[] {
  const { branchId, user } = useAuth();
  const [rows, setRows] = useState<HeldPlan[]>(() => readHeld(branchId, user?.id));
  useEffect(() => {
    setRows(readHeld(branchId, user?.id));
    return onHeldChange(() => setRows(readHeld(branchId, user?.id)));
  }, [branchId, user?.id]);
  return rows;
}

export function HeldBar() {
  const { accessToken, branchId, user } = useAuth();
  const ctx = useMemo<Ctx | null>(() => (accessToken && branchId ? { token: accessToken, branchId } : null), [accessToken, branchId]);
  const line = useLine();
  const held = useHeldPlans();
  const [sending, setSending] = useState(false);
  const [sentWords, setSentWords] = useState<string | null>(null);
  const running = useRef(false);
  const waiting = held.filter((p) => !p.refusal);
  const refused = held.filter((p) => p.refusal);
  // The latest list, read inside the effect without making each new array re-run it.
  const waitingRef = useRef(waiting);
  waitingRef.current = waiting;

  // The line is back: send each held order once, oldest first.
  useEffect(() => {
    if (!line.up || !ctx || !user?.id || running.current || waiting.length === 0) return;
    running.current = true;
    setSending(true);
    void (async () => {
      let sent = 0;
      for (const p of [...waitingRef.current].sort((a, b) => a.since.localeCompare(b.since))) {
        const r = await replayPlan(ctx, p);
        if (r.done) sent += 1;
        else if (r.dropped) break;
      }
      running.current = false;
      setSending(false);
      if (sent) setSentWords(`${sent === 1 ? "1 held order" : `${sent} held orders`} sent, once each.`);
    })();
  }, [line.up, ctx, user?.id, waiting.length]);

  useEffect(() => {
    if (!sentWords) return;
    const t = window.setTimeout(() => setSentWords(null), 6_000);
    return () => window.clearTimeout(t);
  }, [sentWords]);

  const count = waiting.length;
  const orders = `${count === 1 ? "1 order" : `${count} orders`} held on this terminal`;
  return (
    <div className="flex flex-col gap-kit-8 empty:hidden" data-held-bar data-line={line.up ? "up" : "down"} data-held-count={held.length}>
      {!line.up ? (
        <Banner
          tone="red"
          title={count ? `Not connected · ${orders}` : "Not connected"}
          detail={`Keep taking orders. Held lines send themselves once, never twice, when the line is back. Payments by card and mobile money wait. Since ${hhmm(line.since ?? Date.now())}`}
        />
      ) : sending ? (
        <Banner tone="amber" title={`Sending ${orders}…`} detail="Each goes once: a line that already arrived is not sent again." />
      ) : null}
      {sentWords ? <Banner tone="green" title={sentWords} /> : null}
      {refused.map((p) => (
        <Banner key={p.id} tone="red" title={`The order held for ${p.tableLabel || "a table"} was not sent`} detail={`${p.refusal} Open the table to remove it or take it again.`} />
      ))}
    </div>
  );
}
