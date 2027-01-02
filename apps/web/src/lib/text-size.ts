/**
 * S0 part 2 (V3-53): the size of letters on this machine. Three steps, the drawing's LET: normal
 * (1), larger (1.12), largest (1.25). Kept on the machine, set as data-text on <html> before the
 * first paint (pages/_document.tsx reads the same key), and read by every kit type style.
 */
import { useCallback, useEffect, useState } from "react";

export type TextSize = "s" | "m" | "l";
export const TEXT_SIZE_KEY = "nimbus.textSize";
export const TEXT_SIZES: readonly TextSize[] = ["s", "m", "l"];

export function readTextSize(): TextSize {
  try {
    const v = window.localStorage.getItem(TEXT_SIZE_KEY);
    return v === "m" || v === "l" ? v : "s";
  } catch {
    return "s";
  }
}

export function applyTextSize(size: TextSize) {
  if (typeof document === "undefined") return;
  if (size === "s") document.documentElement.removeAttribute("data-text");
  else document.documentElement.setAttribute("data-text", size);
}

/** The machine's size of letters, and a way to change it. */
export function useTextSize(): [TextSize, (s: TextSize) => void] {
  const [size, setSize] = useState<TextSize>("s");
  useEffect(() => setSize(readTextSize()), []);
  const change = useCallback((s: TextSize) => {
    try {
      window.localStorage.setItem(TEXT_SIZE_KEY, s);
    } catch {
      /* storage blocked: the size holds for this visit only */
    }
    applyTextSize(s);
    setSize(s);
  }, []);
  return [size, change];
}
