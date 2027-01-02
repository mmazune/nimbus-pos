/**
 * Whether the API answers, and since when it does not. lib/api/client signals the
 * line on every call; while it is down the API's health is asked every 5 seconds (any answer brings
 * it back). Kept apart from HeldBar (which draws the bar) so the order session can read the line
 * without the kit.
 */
import { useEffect, useState } from "react";

import { apiRequest, isLineUp, LINE_EVENT } from "@/lib/api/client";
import { useEvery } from "@/lib/api/live";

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
  useEvery(state.up ? null : 5_000, () => {
    void apiRequest("/api/health", { timeoutMs: 4_000 }).catch(() => undefined);
  });
  return state;
}
