import type { Lane } from "@/lib/late";
import { en } from "@/words/en";

import { FOCUS, TAP } from "../states";

/**
 * S0 part 4: a ticket (drawing board.js `cell`, app.css `.tkt .tkh .tkb .tk1 .tkm`). Its head wears the
 * colour of its lane; the dishes stand under it with every choice and every warning. Large on the kitchen
 * screen, larger on the wall, small where many must stand under the first ones. How late it is comes in as
 * a lane worked out by lib/late.ts; the ticket never decides it.
 */
export type TicketDish = { qty: number; name: string; choices?: string; void?: boolean };
export type TicketWarning = { kind: "allergy" | "again" | "changed" | "note"; text: string };

export type StageTicketProps = {
  /** The big number: the table, or a tab's or a bag's number. */
  name: string;
  lane: Lane;
  /** "12 min", "31 min" */
  waited: string;
  who?: string;
  dishes: readonly TicketDish[];
  warnings?: readonly TicketWarning[];
  /** large: the kitchen screen; wall: read from three metres; small: under the first ones. */
  size?: "large" | "wall" | "small";
  /** Chosen on the wall by its number: ringed. */
  chosen?: boolean;
  /** Another ticket is chosen: this one steps back. */
  dimmed?: boolean;
  /** "1 of 2" when a long ticket is cut into parts. */
  part?: string;
  onReady?: () => void;
  onPress?: () => void;
};

const HEAD: Record<Lane, string> = {
  first: "bg-kit-late-lane text-kit-late-ink",
  late: "bg-kit-late-lane text-kit-late-ink",
  soon: "bg-kit-soon text-kit-soon-ink",
  wait: "bg-kit-wait text-kit-wait-ink",
  new: "bg-kit-new text-kit-stage-ink",
};
const WARN: Record<TicketWarning["kind"], string> = {
  allergy: "bg-kit-allergy text-kit-allergy-ink",
  again: "bg-kit-red-t text-kit-red",
  changed: "bg-kit-amber-t text-kit-amber",
  note: "bg-kit-tonal text-kit-primary",
};

export function StageTicket({ name, lane, waited, who, dishes, warnings = [], size = "large", chosen = false, dimmed = false, part, onReady, onPress }: StageTicketProps) {
  const wall = size === "wall";
  const small = size === "small";
  const label = [en.table.table(name), en.ticket.lanes[lane === "first" ? "late" : lane], waited, ...warnings.map((w) => w.text), ...dishes.map((d) => `${d.qty} ${d.name}${d.void ? `, ${en.ticket.doNotMake}` : ""}`)].join(", ");
  return (
    <section
      data-kit-part="stage-ticket"
      data-lane={lane}
      aria-label={label}
      role={onPress ? "button" : undefined}
      tabIndex={onPress ? 0 : undefined}
      onClick={onPress}
      onKeyDown={onPress ? (e) => (e.key === "Enter" || e.key === " ") && onPress() : undefined}
      className={[
        "flex min-w-0 flex-none flex-col overflow-hidden bg-kit-card text-left font-kit text-kit-page-ink",
        wall ? "rounded-kit-stage-wall-ticket" : "rounded-kit-stage-ticket",
        chosen ? "relative z-kit-sticky shadow-kit-stage-chosen" : "",
        dimmed ? "opacity-kit-second-line" : "",
        onPress ? `${FOCUS} ${TAP}` : "",
      ].join(" ")}
    >
      <div
        data-kit-part="ticket-head"
        className={[
          "flex items-center",
          small ? "min-h-kit-stage-ticket-head-sm gap-kit-8 px-kit-9" : wall ? "min-h-kit-stage-wall-head gap-kit-8 px-kit-10 pb-kit-10 pt-kit-2" : "min-h-kit-stage-ticket-head gap-kit-6 px-kit-12 pb-kit-12 pt-kit-4",
          HEAD[lane],
        ].join(" ")}
      >
        <b className={["flex-none whitespace-nowrap", small ? "text-kit-stage-head" : wall ? "text-kit-stage-wall-no" : "text-kit-stage-tkt-no"].join(" ")}>{name}</b>
        <span className="min-w-0 flex-1 overflow-hidden whitespace-nowrap text-kit-stage-tkt-who">{part ?? who ?? ""}</span>
        <span className={["flex-none whitespace-nowrap", wall ? "text-kit-stage-wall-min" : "text-kit-stage-tkt-min"].join(" ")}>{waited}</span>
      </div>
      <div className={["flex flex-col", small ? "px-kit-9 py-kit-4" : "px-kit-12 pb-kit-6 pt-kit-6"].join(" ")}>
        {warnings.map((w, i) => (
          <p key={i} className={["mb-kit-3 rounded-kit-badge px-kit-7 text-kit-stage-tkt-who", WARN[w.kind]].join(" ")}>
            {w.text}
          </p>
        ))}
        {dishes.map((d, i) => (
          <p
            key={i}
            className={[
              "flex items-baseline gap-kit-9",
              small ? "text-kit-stage-dish-sm" : wall ? "text-kit-stage-wall-dish" : "text-kit-stage-dish",
              d.void ? "text-kit-page-ink-2 line-through" : "",
            ].join(" ")}
          >
            <b className="min-w-kit-stage-avatar flex-none tabular-nums">{d.qty}</b>
            <span className="min-w-0 flex-1 break-words">
              {d.name}
              {d.choices ? <small className={["block font-kit-semibold", small ? "text-kit-small" : wall ? "text-kit-stage-wall-mod" : "text-kit-stage-mod"].join(" ")}>{d.choices}</small> : null}
              {d.void ? <small className="ml-kit-6 no-underline">{en.ticket.doNotMake}</small> : null}
            </span>
          </p>
        ))}
      </div>
      {onReady && !small ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onReady();
          }}
          className={[
            "mx-kit-6 mb-kit-6 min-h-kit-target rounded-kit-control text-kit-button",
            lane === "late" || lane === "first" ? "bg-kit-wait-ink text-kit-stage-ink" : "bg-kit-ready-t text-kit-ready-t-ink",
            FOCUS,
            TAP,
          ].join(" ")}
        >
          {en.ticket.ready}
        </button>
      ) : null}
    </section>
  );
}
