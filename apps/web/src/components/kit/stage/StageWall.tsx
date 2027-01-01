import { useBox, useFitCount } from "@/lib/use-box";
import { en } from "@/words/en";

import { KitIcon } from "../KitIcon";
import { FOCUS, TAP } from "../states";
import { StageBoard, type BoardTicket } from "./StageBoard";

/**
 * S0 part 4: the screen on the wall (drawing board.js `wallV`, app.css `.wl1 .wmn .wrail .pk1 .pd1`).
 * Read from three metres, worked from a number pad: the big number on the ticket, then Enter. Beside the
 * board: what is Ready and waits to be taken, what was Served, and the pad. At the foot what to make.
 * The wall keeps no state of its own: the screen holds what was typed and says what the pad means.
 */
export type WallReady = { id: string; name: string; since: string };
export type WallServed = { id: string; name: string; at: string };

export type StageWallProps = {
  place: string;
  clock: string;
  /** false: nothing reaches this screen; the foot of the board says so. */
  alive?: boolean;
  tickets: readonly BoardTicket[];
  ready: readonly WallReady[];
  served: readonly WallServed[];
  /** What was typed on the pad so far. */
  typed: string;
  /** What the pad means now: "Type an order's number, then Enter". */
  says: string;
  tone?: "plain" | "go" | "no";
  onKey?: (key: string) => void;
  chosenId?: string;
  toMake: readonly string[];
  soldOut?: readonly string[];
  onlyLeft?: readonly string[];
};

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "enter"] as const;

/**
 * The drawing lays a wall out for a 1280 x 720 television and zooms that layout to the screen it
 * stands on (index.html, the kwall device). The kit does the same: its sizes are the drawing's at
 * 1280, and the whole wall is zoomed to its own box, so a 1920 x 1080 screen shows it at 1.5.
 */
const WALL_BASE = { width: 1280, height: 720 };

export function StageWall(props: StageWallProps) {
  const [ref, box] = useBox<HTMLDivElement>();
  const z = box.width && box.height ? Math.min(box.width / WALL_BASE.width, box.height / WALL_BASE.height) : 1;
  return (
    <div ref={ref} className="h-full min-h-0 overflow-hidden bg-kit-stage-wall">
      <div style={box.width ? { zoom: z, width: box.width / z, height: box.height / z } : { height: "100%" }}>
        <WallLayout {...props} />
      </div>
    </div>
  );
}

function WallLayout({ place, clock, alive = true, tickets, ready, served, typed, says, tone = "plain", onKey, chosenId, toMake, soldOut = [], onlyLeft = [] }: StageWallProps) {
  const [readyRef, readyShown] = useFitCount<HTMLElement>(ready.length, ready.map((r) => r.id).join(","));
  return (
    <div data-kit-part="stage-wall" className="flex h-full min-h-0 flex-col bg-kit-stage-wall font-kit text-kit-stage-ink">
      <div className="grid min-h-0 flex-1 grid-cols-kit-wall">
        <div className="min-h-0 px-kit-12 py-kit-10">
          <StageBoard tickets={tickets} mode="wall" chosenId={chosenId} empty={en.state.empty} />
        </div>
        <aside className="flex min-h-0 flex-col gap-kit-10 py-kit-10 pr-kit-12">
          <section className="flex min-h-kit-stage-ticket-head items-center gap-kit-10 rounded-kit-stage-rail bg-kit-primary px-kit-12">
            <b className="text-kit-stage-rail-head">{place}</b>
            <b className="ml-auto text-kit-stage-clock tabular-nums">{clock}</b>
            <i aria-label={alive ? en.wall.alive : en.wall.dead} role="img" className={["h-kit-stage-dot w-kit-stage-dot rounded-kit-full", alive ? "bg-kit-ready" : "bg-kit-late-word"].join(" ")} />
          </section>
          <section ref={readyRef} aria-label={en.wall.ready} className="min-h-0 shrink overflow-hidden rounded-kit-stage-rail bg-kit-stage-rail-ready px-kit-12 py-kit-10 text-kit-stage-ink">
            <h3 className="flex items-center gap-kit-8 text-kit-stage-rail-head">
              <span className="flex flex-none rounded-kit-stage-count bg-kit-ready p-kit-4 text-kit-ready-ink"><KitIcon name="ready" size="inButton" /></span>
              <b>{en.wall.ready}</b>
              <span className="ml-auto tabular-nums">{ready.length}</span>
            </h3>
            {ready.length ? (
              <div className="mt-kit-9 grid grid-cols-kit-two gap-kit-7">
                {ready.slice(0, readyShown).map((r) => (
                  <span key={r.id} className="rounded-kit-stage-lane bg-kit-ready px-kit-8 pb-kit-4 pt-kit-3 text-kit-ready-ink">
                    <b className="block text-kit-stage-ready-no">{r.name}</b>
                    <small className="text-kit-stage-rail-since">{r.since}</small>
                  </span>
                ))}
                {readyShown < ready.length ? (
                  <span data-kit-part="stage-rest" className="flex items-center rounded-kit-control px-kit-8 py-kit-5 text-kit-stage-head">
                    {en.ticket.more(ready.length - readyShown)}
                  </span>
                ) : null}
              </div>
            ) : (
              <p className="mt-kit-8 text-kit-body">{en.wall.nothingReady}</p>
            )}
          </section>
          <section aria-label={en.wall.served} className="rounded-kit-stage-rail bg-kit-stage-raised px-kit-12 py-kit-10">
            <h3 className="flex items-center gap-kit-8 text-kit-stage-rail-head">
              <span className="flex flex-none rounded-kit-stage-count bg-kit-stage-served-icon p-kit-4 text-kit-stage-ink"><KitIcon name="done" size="inButton" /></span>
              <b>{en.wall.served}</b>
            </h3>
            <p className="mt-kit-4 flex flex-wrap gap-kit-10 text-kit-body">
              {served.length ? (
                served.map((s) => (
                  <span key={s.id}>
                    {s.name} <small className="text-kit-stage-ink-2">{s.at}</small>
                  </span>
                ))
              ) : (
                <small className="text-kit-stage-ink-2">{en.wall.nothingServed}</small>
              )}
            </p>
          </section>
          <section aria-label={en.wall.pad} className="rounded-kit-stage-rail bg-kit-stage-raised px-kit-12 py-kit-10">
            <div className="mb-kit-8 flex min-h-kit-target items-center gap-kit-8" aria-live="polite">
              {typed ? <b className="text-kit-stage-display tabular-nums">{typed}</b> : null}
              <span className={["text-kit-stage-jump", tone === "go" ? "text-kit-ready-soft" : tone === "no" ? "text-kit-late-soft" : "text-kit-stage-ink-2"].join(" ")}>{says}</span>
            </div>
            <div className="grid grid-cols-kit-pad gap-kit-6">
              {KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  data-kit-part="pad-key"
                  onClick={() => onKey?.(k)}
                  aria-label={k === "clear" ? en.wall.clear : k === "enter" ? en.wall.enterReady : k}
                  className={[
                    "flex h-kit-stage-pad-key items-center justify-center rounded-kit-stage-key text-kit-stage-key",
                    k === "enter" ? (tone === "go" ? "bg-kit-ready text-kit-ready-ink" : "bg-kit-new-2 text-kit-stage-ink") : "bg-kit-stage-raised-2 text-kit-stage-ink",
                    FOCUS,
                    TAP,
                  ].join(" ")}
                >
                  {k === "clear" ? <KitIcon name="back" size="inButton" /> : k === "enter" ? <KitIcon name="success" size="inButton" /> : k}
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>
      <footer className="flex flex-none flex-wrap items-center gap-kit-12 bg-kit-stage-raised px-kit-16 py-kit-8 text-kit-stage-head">
        <span className="text-kit-stage-ink-2">{en.ticket.toMake}</span>
        {toMake.map((m) => (
          <b key={m}>{m}</b>
        ))}
        {soldOut.length ? <span className="ml-auto text-kit-stage-ink-2">{en.ticket.soldOut}</span> : null}
        {soldOut.map((m) => (
          <b key={m} className="text-kit-late-soft">
            {m}
          </b>
        ))}
        {onlyLeft.length ? <span className="text-kit-stage-ink-2">{en.ticket.onlyLeft}</span> : null}
        {onlyLeft.map((m) => (
          <b key={m} className="text-kit-soon">
            {m}
          </b>
        ))}
      </footer>
    </div>
  );
}
