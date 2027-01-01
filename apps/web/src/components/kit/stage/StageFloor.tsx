import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { densityOf, useBox } from "@/lib/use-box";
import { en } from "@/words/en";

import { FOCUS, TAP } from "../states";
import { StageAdd, StageTable, type StageTableProps } from "./StageTable";

/**
 * S0 part 4: the floor on the stage (drawing tables.js `V.floor`, app.css `.fbar .chips .jmp .fs .tls`).
 * The counts are doors: tap one and only those stay. The jumps go straight to one part of the house and
 * light up with the part on the glass. Cards keep one size; when there are more than the glass holds the
 * floor scrolls, in its own box, and nothing is squeezed.
 */
export type FloorCount = { key: string; label: string; count: number; dot?: "late" | "ready" | "bill" };
export type FloorJump = { key: string; label: string; small?: string };
export type FloorSection = {
  key: string;
  head: string;
  sub?: string;
  tables: readonly (StageTableProps & { id: string })[];
  add?: string;
  onAdd?: () => void;
};

export type StageFloorProps = {
  counts: readonly FloorCount[];
  chosen: string;
  onChoose?: (key: string) => void;
  jumps?: readonly FloorJump[];
  sections: readonly FloorSection[];
  /** Said where a section holds nothing at all (a filter chose none). */
  none?: ReactNode;
  /** The section to stand at when the floor opens again (Back restores it). */
  startAt?: string;
  onAt?: (key: string) => void;
};

const DOT: Record<NonNullable<FloorCount["dot"]>, string> = {
  late: "bg-kit-late-word",
  ready: "bg-kit-ready",
  bill: "bg-kit-new-word",
};

export function StageFloor({ counts, chosen, onChoose, jumps = [], sections, none, startAt, onAt }: StageFloorProps) {
  const [boxRef, box] = useBox<HTMLDivElement>();
  const scroller = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<string | undefined>(startAt ?? jumps[0]?.key);
  const density = densityOf(box.width);
  const phone = density === "phone";

  const jump = useCallback((key: string) => {
    const s = scroller.current;
    const q = s?.querySelector<HTMLElement>(`[data-sec="${key}"]`);
    if (!s || !q) return;
    const still = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    s.scrollTo({ top: q.offsetTop - s.offsetTop, behavior: still ? "auto" : "smooth" });
  }, []);

  // Back: stand at the same part of the house again.
  useEffect(() => {
    if (startAt) jump(startAt);
  }, [startAt, jump]);

  const onScroll = () => {
    const s = scroller.current;
    if (!s) return;
    let now: string | undefined;
    s.querySelectorAll<HTMLElement>("[data-sec]").forEach((q) => {
      if (q.offsetTop - s.offsetTop <= s.scrollTop + 60) now = q.dataset.sec;
    });
    if (s.scrollTop + s.clientHeight >= s.scrollHeight - 4) {
      const all = s.querySelectorAll<HTMLElement>("[data-sec]");
      now = all[all.length - 1]?.dataset.sec;
    }
    if (now && now !== at) {
      setAt(now);
      onAt?.(now);
    }
  };

  const shown = sections.filter((s) => s.tables.length || s.add);
  return (
    <div ref={boxRef} data-kit-part="stage-floor" className="flex h-full min-h-0 flex-col bg-kit-stage font-kit text-kit-stage-ink">
      <div className="flex flex-none flex-col gap-kit-8 pb-kit-8">
        <div role="group" aria-label={en.floor.jump} className={["flex", phone ? "flex-wrap gap-kit-4" : "gap-kit-6"].join(" ")}>
          {counts.map((c) => {
            const on = c.key === chosen;
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={on}
                onClick={() => onChoose?.(c.key)}
                className={[
                  "inline-flex min-h-kit-target min-w-kit-target flex-auto items-center justify-center gap-kit-6 whitespace-nowrap rounded-kit-stage-jump text-kit-stage-jump",
                  phone ? "px-kit-5" : "px-kit-10",
                  on ? "bg-kit-stage-ink text-kit-wait-ink" : "bg-kit-stage-raised text-kit-stage-ink-3",
                  FOCUS,
                  TAP,
                ].join(" ")}
              >
                {c.dot ? <i aria-hidden="true" className={["h-kit-stage-dot w-kit-stage-dot rounded-kit-full", c.count ? DOT[c.dot] : "bg-kit-stage-edge"].join(" ")} /> : null}
                {c.label} <b className={on ? "text-kit-wait-ink" : "text-kit-stage-ink"}>{c.count}</b>
              </button>
            );
          })}
        </div>
        {jumps.length ? (
          <div role="group" aria-label={en.floor.jump} className="flex flex-wrap gap-kit-2 rounded-kit-stage-jump bg-kit-stage-raised-2 p-kit-3">
            {jumps.map((j) => {
              const on = j.key === at;
              return (
                <button
                  key={j.key}
                  type="button"
                  data-kit-part="stage-jump"
                  aria-current={on ? "true" : undefined}
                  onClick={() => jump(j.key)}
                  className={[
                    "min-h-kit-stage-jump min-w-kit-target flex-1 whitespace-nowrap rounded-kit-stage-jump-button px-kit-6 text-kit-stage-jump",
                    on ? "bg-kit-stage-ink text-kit-wait-ink" : "text-kit-stage-ink-3",
                    FOCUS,
                    TAP,
                  ].join(" ")}
                >
                  {j.label}
                  {j.small && !phone ? <small className="ml-kit-4 font-kit-regular">{j.small}</small> : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
      <div ref={scroller} onScroll={onScroll} tabIndex={0} aria-label={en.floor.all} className={["min-h-0 flex-1 overflow-y-auto overscroll-contain", FOCUS].join(" ")}>
        {shown.length ? (
          shown.map((s) => (
            <section key={s.key} data-sec={s.key} aria-label={s.head}>
              <header className="sticky top-kit-0 z-kit-sticky flex min-h-kit-section items-baseline gap-kit-8 bg-kit-stage">
                <b className="text-kit-stage-head text-kit-stage-ink">{s.head}</b>
                {s.sub ? <span className="text-kit-stage-meta text-kit-stage-ink-2">{s.sub}</span> : null}
              </header>
              <div className={["grid pb-kit-12", phone ? "grid-cols-kit-floor-phone gap-kit-8" : "grid-cols-kit-floor gap-kit-10"].join(" ")}>
                {s.tables.map(({ id, ...t }) => (
                  <StageTable key={id} {...t} density={density} />
                ))}
                {s.add ? <StageAdd word={s.add} density={density} onPress={s.onAdd} /> : null}
              </div>
            </section>
          ))
        ) : (
          <div className="py-kit-24 text-kit-stage-ink-2">{none}</div>
        )}
      </div>
    </div>
  );
}
