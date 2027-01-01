/**
 * S0 part 3: a part is measured on the box it stands in, never on the window (V3-51). One hook
 * gives the width and height of an element, updated when the box changes (ResizeObserver; no timer).
 */
import { useEffect, useRef, useState, type RefObject } from "react";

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

/** The density a box asks for, by its own width (the drawing's phone card below 600). */
export function densityOf(width: number): "phone" | "roomy" {
  return width > 0 && width < 600 ? "phone" : "roomy";
}
