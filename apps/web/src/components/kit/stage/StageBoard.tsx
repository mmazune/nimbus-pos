import { useLayoutEffect, useState } from "react";

import { LANES, byCooking, type Lane } from "@/lib/late";
import { useBox } from "@/lib/use-box";
import { en } from "@/words/en";

import type { OperationalIconName } from "@/components/pos-shell/role-icons";

import { KitIcon } from "../KitIcon";
import { StageTicket, type StageTicketProps } from "./StageTicket";

/** The drawing's lane marks (kitchen.js GR_): again, alert, later, dots, bell. */
const LANE_ICON: Record<Lane, OperationalIconName> = { first: "refresh", late: "alert", soon: "time", wait: "more", new: "alerts" };

/**
 * S0 part 4: the board with lanes (drawing board.js `board`, kitchen.js `lanes`). One lane for each way a
 * ticket can stand: late on the left, new on the right. The columns follow the width of the box it stands
 * in; a lane with more tickets takes more of them. On the wall the first tickets of a lane stay large and
 * the others stand small under them; what still does not fit is counted, with its numbers, never cut.
 */
export type BoardTicket = StageTicketProps & { id: string; waitedMin: number };

export type StageBoardProps = {
  tickets: readonly BoardTicket[];
  /** wall: no scrolling, read from three metres; screen: the kitchen's own screen, it scrolls. */
  mode?: "screen" | "wall";
  /** At most this many large tickets in a wall column (all, unless given); the rest go small when they do not fit. */
  largePerColumn?: number;
  /** How many small tickets a wall column holds before they are only counted. */
  smallPerColumn?: number;
  chosenId?: string;
  onPress?: (id: string) => void;
  onReady?: (id: string) => void;
  empty?: string;
};

const HEAD: Record<(typeof LANES)[number]["key"], string> = {
  late: "bg-kit-late-lane text-kit-late-ink",
  soon: "bg-kit-soon text-kit-soon-ink",
  wait: "bg-kit-wait text-kit-wait-ink",
  new: "bg-kit-new text-kit-stage-ink",
};

function columnsFor(width: number): number {
  if (width <= 0) return 4;
  if (width < 600) return 1;
  if (width < 700) return 2;
  if (width < 900) return 3;
  if (width < 1000) return 4;
  if (width < 1340) return 5;
  return 6;
}

/** Shares the columns: each lane one, the rest to the lanes that wait the most per column. */
function share(counts: number[], cols: number): number[] {
  const c: number[] = counts.map((n) => (n ? 1 : 0));
  let left = cols - c.reduce((a, b) => a + b, 0);
  while (left > 0) {
    let best = -1;
    let most = 0;
    counts.forEach((n, i) => {
      if (!n || c[i] >= n) return;
      const per = n / c[i];
      if (per > most) {
        most = per;
        best = i;
      }
    });
    if (best < 0) break;
    c[best]++;
    left--;
  }
  return c;
}

export function StageBoard({ tickets, mode = "screen", largePerColumn = Number.POSITIVE_INFINITY, smallPerColumn = 4, chosenId, onPress, onReady, empty }: StageBoardProps) {
  const [ref, box] = useBox<HTMLDivElement>();
  const wall = mode === "wall";
  const lanes = LANES.map((l) => ({ ...l, list: byCooking(tickets.filter((t) => (l.holds as readonly Lane[]).includes(t.lane))) }));
  const present = lanes.filter((l) => l.list.length);
  const cols = Math.max(columnsFor(box.width), present.length);
  const spans = share(lanes.map((l) => l.list.length), box.width < 600 && box.width > 0 ? present.length : cols);
  return (
    <div
      ref={ref}
      data-kit-part="stage-board"
      className={["grid min-h-0 gap-kit-12 bg-kit-stage font-kit", wall ? "h-full overflow-hidden" : ""].join(" ")}
      style={{ gridTemplateColumns: box.width > 0 && box.width < 600 ? "minmax(0,1fr)" : `repeat(${spans.reduce((a, b) => a + b, 0) || 1}, minmax(0, 1fr))` }}
    >
      {present.length === 0 ? <p className="py-kit-24 text-kit-body text-kit-stage-ink-2">{empty}</p> : null}
      {lanes.map((l, i) => {
        if (!l.list.length) return null;
        const c = box.width > 0 && box.width < 600 ? 1 : spans[i];
        const columns: BoardTicket[][] = Array.from({ length: c }, () => []);
        l.list.forEach((t, k) => columns[k % c].push(t));
        return (
          <section key={l.key} data-lane={l.key} aria-label={`${en.ticket.lanes[l.key]}, ${l.list.length}`} className="flex min-h-0 min-w-0 flex-col gap-kit-8" style={{ gridColumn: `span ${c}` }}>
            <h3
              data-kit-part="lane-head"
              className={[
                "flex flex-none items-center",
                wall ? "h-kit-stage-wall-lane-head gap-kit-6 rounded-kit-stage-wall-lane pl-kit-7 pr-kit-6" : "h-kit-stage-lane-head gap-kit-8 rounded-kit-stage-lane px-kit-9",
                HEAD[l.key],
              ].join(" ")}
            >
              <KitIcon name={LANE_ICON[l.key]} size="lane" />
              <b className={["whitespace-nowrap", wall ? "text-kit-stage-wall-lane" : "text-kit-stage-lane"].join(" ")}>{en.ticket.lanes[l.key]}</b>
              <span className={["ml-auto tabular-nums", wall ? "rounded-kit-stage-wall-count bg-kit-stage-wall-count-bg px-kit-5 text-kit-stage-wall-count" : "rounded-kit-stage-count bg-kit-stage-count px-kit-7 text-kit-stage-lane-count"].join(" ")}>{l.list.length}</span>
            </h3>
            <div className="grid min-h-0 flex-1 gap-kit-12" style={{ gridTemplateColumns: `repeat(${c}, minmax(0, 1fr))` }}>
              {columns.map((col, ci) =>
                wall ? (
                  <WallColumn key={ci} col={col} largePerColumn={largePerColumn} smallPerColumn={smallPerColumn} chosenId={chosenId} onPress={onPress} />
                ) : (
                  <div key={ci} className="flex min-h-0 min-w-0 flex-col gap-kit-10">
                    {col.map(({ id, waitedMin: _w, ...t }) => (
                      <StageTicket key={id} {...t} size="large" chosen={chosenId === id} dimmed={Boolean(chosenId) && chosenId !== id} onPress={onPress ? () => onPress(id) : undefined} onReady={onReady ? () => onReady(id) : undefined} />
                    ))}
                  </div>
                ),
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/**
 * One column of a wall. Every ticket stands large (up to `largePerColumn`) while the column holds them;
 * when it does not (larger letters, a long ticket), the lowest large one goes small, measured on the
 * rendered column, up to `smallPerColumn` small ones; past those the rest are named at the foot.
 */
function WallColumn({ col, largePerColumn, smallPerColumn, chosenId, onPress }: { col: BoardTicket[]; largePerColumn: number; smallPerColumn: number; chosenId?: string; onPress?: (id: string) => void }) {
  const [ref, box] = useBox<HTMLDivElement>();
  // The counts are kept for one set of tickets in one height; anything new starts again from the top.
  const sig = `${col.map((t) => t.id).join(",")}|${box.height}|${largePerColumn}|${smallPerColumn}`;
  const lg0 = Math.min(largePerColumn, col.length);
  const [kept, setFit] = useState({ sig, lg: lg0, sm: smallPerColumn });
  const fit = kept.sig === sig ? kept : { sig, lg: lg0, sm: smallPerColumn };
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || el.scrollHeight <= el.clientHeight + 1) return;
    // the drawing keeps tickets large while they fit: the lowest large one goes small first, and only
    // when none is large do the small ones give way to the names at the foot
    if (fit.lg > 0) setFit({ sig, lg: fit.lg - 1, sm: fit.sm });
    else if (fit.sm > 0) setFit({ sig, lg: 0, sm: fit.sm - 1 });
  });
  const large = col.slice(0, fit.lg);
  const small = col.slice(fit.lg, fit.lg + fit.sm);
  const rest = col.slice(fit.lg + fit.sm);
  return (
    <div ref={ref} className="flex min-h-0 min-w-0 flex-col gap-kit-10">
      {large.map(({ id, waitedMin: _w, ...t }) => (
        <StageTicket key={id} {...t} size="wall" chosen={chosenId === id} dimmed={Boolean(chosenId) && chosenId !== id} onPress={onPress ? () => onPress(id) : undefined} />
      ))}
      {small.map(({ id, waitedMin: _w, ...t }) => (
        <StageTicket key={id} {...t} size="small" chosen={chosenId === id} dimmed={Boolean(chosenId) && chosenId !== id} onPress={onPress ? () => onPress(id) : undefined} />
      ))}
      {rest.length ? (
        <div data-kit-part="stage-rest" className="rounded-kit-stage-wall-ticket bg-kit-stage-raised p-kit-8 text-kit-stage-ink">
          <b className="text-kit-stage-head">{en.ticket.more(rest.length)}</b>
          <div className="mt-kit-4 grid grid-cols-kit-pad gap-kit-4">
            {rest.map((t) => (
              <span key={t.id} className={["rounded-kit-stage-count px-kit-6 text-center text-kit-stage-head", HEAD[t.lane === "first" ? "late" : (t.lane as "late")]].join(" ")}>
                {t.name}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
