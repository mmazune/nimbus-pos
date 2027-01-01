import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { Text } from "@/components/kit";

/**
 * Set when /kit?only=<id> renders one frame alone: `host` is the element it is drawn into (the rest
 * of the gallery is hidden), `fit` makes it take the window's size instead of its own (?fit=1), so
 * the width probes can read a part at 360, 390, 800, 1366 and 1920.
 */
export type Solo = { id: string; host: HTMLElement | null; fit: boolean };
export const SoloContext = createContext<Solo | null>(null);

function useWindowSize(on: boolean) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    if (!on) return;
    const update = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [on]);
  return size;
}

export type FrameProps = {
  id: string;
  label: string;
  width: number;
  height: number;
  children: ReactNode;
};

/**
 * A device-sized frame. In the gallery it is scaled down (CSS transform) to fit
 * the page width, so nothing scrolls sideways; a transform does not change
 * layout sizes, so offsetWidth/offsetHeight still measure the real px. With
 * ?only=<id> it renders alone at scale 1, for screenshots beside the drawings.
 */
export function Frame({ id, label, width: ownWidth, height: ownHeight, children }: FrameProps) {
  const solo = useContext(SoloContext);
  const win = useWindowSize(Boolean(solo && solo.id === id && solo.fit));
  const width = win ? win.width : ownWidth;
  const height = win ? win.height : ownHeight;
  const outer = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState<number | null>(null);

  useEffect(() => {
    const el = outer.current;
    if (!el || solo) return;
    const update = () => setAvailable(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [solo]);

  const inner = (
    <div
      data-kit-frame={id}
      className={["relative flex flex-col bg-kit-canvas text-kit-text font-kit", win ? "overflow-x-hidden overflow-y-auto" : "overflow-hidden"].join(" ")}
      style={{
        width,
        height,
        transform: solo ? undefined : `scale(${available ? Math.min(1, available / width) : 1})`,
        transformOrigin: "0 0",
      }}
    >
      {children}
    </div>
  );

  if (solo) return solo.id === id && solo.host && (!solo.fit || win) ? createPortal(inner, solo.host) : null;

  const scale = available ? Math.min(1, available / width) : 1;
  return (
    <figure className="m-kit-0 flex w-full flex-col gap-kit-8" style={{ maxWidth: width }}>
      <figcaption>
        <Text variant="small" tone="muted">
          {`${label} · ${width} × ${height}${scale < 1 ? ` · shown at ${Math.round(scale * 100)} %` : ""}`}
        </Text>
      </figcaption>
      <div ref={outer} className="w-full">
        <div className="max-w-full overflow-hidden rounded-kit-card-lg shadow-kit-raised" style={{ width: width * scale, height: height * scale }}>
          {inner}
        </div>
      </div>
    </figure>
  );
}
