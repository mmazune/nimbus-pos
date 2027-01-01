/**
 * S0 part 3: a part is measured on the box it stands in, never on the window (V3-51). One hook
 * gives the width and height of an element, updated when the box changes (ResizeObserver; no timer).
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

export type Box = { width: number; height: number };

export function useBox<T extends HTMLElement>(): [RefObject<T>, Box] {
  const ref = useRef<T>(null);
  const [box, setBox] = useState<Box>({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => {
      const r = entry.contentRect;
      setBox((b) => (b.width === r.width && b.height === r.height ? b : { width: r.width, height: r.height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, box];
}

/**
 * The shortening order of a row (app-shell 2.4): how many of its `steps` a row must drop so that
 * nothing in it is cut. It starts at 0 each time the row's box or `sig` (what it shows) changes, and
 * steps up one at a time while the rendered row is wider than its box. The part decides what each
 * step drops (a station, then a role, then a line of context); the words themselves never shrink.
 */
export function useShorten<T extends HTMLElement>(steps: number, sig: string): [RefObject<T>, number] {
  const [ref, box] = useBox<T>();
  const key = `${sig}|${box.width}|${box.height}`;
  const [kept, setKept] = useState({ key, n: 0 });
  const n = kept.key === key ? kept.n : 0;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || n >= steps) return;
    if (el.scrollWidth > el.clientWidth + 1) setKept({ key, n: n + 1 });
  });
  return [ref, n];
}

/**
 * How many of `total` items a box can show without running past its own height: it starts from all
 * of them each time the box or `sig` changes and takes one away while the rendered box overflows.
 * The part shows the rest as a count ("and 3 more"), so nothing is cut at any size of letters.
 */
export function useFitCount<T extends HTMLElement>(total: number, sig: string): [RefObject<T>, number] {
  const [ref, box] = useBox<T>();
  const key = `${sig}|${total}|${box.width}|${box.height}`;
  const [kept, setKept] = useState({ key, n: total });
  const n = kept.key === key ? kept.n : total;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || n <= 0) return;
    if (el.scrollHeight > el.clientHeight + 1) setKept({ key, n: n - 1 });
  });
  return [ref, n];
}

/** The density a box asks for, by its own width (the drawing's phone card below 600). */
export function densityOf(width: number): "phone" | "roomy" {
  return width > 0 && width < 600 ? "phone" : "roomy";
}
