/**
 * S0 part 3: where the menu stands and where a person was.
 *
 * The menu stands at the foot where people tap and at the top where they sit at a computer, by the
 * machine's own setting (a fine pointer that can hover), never by the width (S0-D4). The office roles of
 * the drawing (TOPN in design/venue/shell.js) get the top; everyone else keeps the foot even at a desk.
 *
 * Back finds the same line again: each page remembers where its scroller stood and which row was chosen,
 * under the history entry it was left on, so ten steps in and ten steps out each land where they were.
 */
import { useEffect, useState, type RefObject } from "react";

const TOP_ROLES = new Set(["manager", "accountant", "owner", "auditor", "storeManager", "storeKeeper", "buyer", "procurement"]);
const FINE = "(hover: hover) and (pointer: fine)";

export type MenuPlace = "top" | "foot";

export function menuPlaceFor(role: string, fine: boolean): MenuPlace {
  return fine && TOP_ROLES.has(role) ? "top" : "foot";
}

export function useMenuPlace(role: string): MenuPlace {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    const q = window.matchMedia(FINE);
    const on = () => setFine(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return menuPlaceFor(role, fine);
}

type Kept = { top: number; row?: string };
const PREFIX = "nimbus.place.";

function entryKey(part: string): string {
  const k = (typeof window !== "undefined" && (window.history.state as { key?: string } | null)?.key) || "entry";
  return `${PREFIX}${k}.${part}`;
}

export function readPlace(part: string): Kept | null {
  try {
    const raw = window.sessionStorage.getItem(entryKey(part));
    return raw ? (JSON.parse(raw) as Kept) : null;
  } catch {
    return null;
  }
}

export function keepPlace(part: string, kept: Kept) {
  try {
    window.sessionStorage.setItem(entryKey(part), JSON.stringify(kept));
  } catch {
    /* storage blocked: Back lands at the top */
  }
}

/**
 * Keeps one scroller's place under this history entry and puts it back when the page opens again.
 * `row` is the row that was chosen; it gets the focus back, so the keys go on from there.
 */
export function useKeepPlace(ref: RefObject<HTMLElement>, part: string, row?: string) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const was = readPlace(part);
    if (was) {
      el.scrollTop = was.top;
      if (was.row) el.querySelector<HTMLElement>(`[data-row="${CSS.escape(was.row)}"]`)?.focus({ preventScroll: true });
    }
    let frame = 0;
    const save = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => keepPlace(part, { top: el.scrollTop, row: readPlace(part)?.row }));
    };
    el.addEventListener("scroll", save, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", save);
    };
  }, [ref, part]);
  useEffect(() => {
    const el = ref.current;
    if (!el || row === undefined) return;
    keepPlace(part, { top: el.scrollTop, row });
  }, [ref, part, row]);
}
