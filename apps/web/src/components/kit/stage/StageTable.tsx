import type { OperationalIconName } from "@/components/pos-shell/role-icons";
import { useShorten } from "@/lib/use-box";
import { en } from "@/words/en";

import { KitIcon } from "../KitIcon";
import { FOCUS, TAP, focusLook, type KitDemo } from "../states";

/**
 * S0 part 4: a table on the stage (drawing design/venue tables.js `card`, app.css `.tbl`).
 * Whose it is fills the card: yours blue, free green, somebody else's deep blue. What happens at it
 * stands in one band at its foot. It takes plain data and calls back; it never asks the API.
 */
export type StageWhose = "mine" | "free" | "other" | "booked" | "paid" | "closed";
export type StageBandKind = "late" | "ready" | "bill" | "send" | "guests" | "paid";
export type StageBand = { kind: StageBandKind; word: string; minutes?: string };

export type StageTableProps = {
  /** "24", or for a tab or a bag the words that find it: "Tab 12", "Bag 115". */
  name: string;
  kind?: "table" | "tab" | "bag";
  whose: StageWhose;
  /** Top right: the open sum ("182K"), "Free", or a booking's hour. */
  meta?: string;
  /** The second line: guests, a person, seats, a note. */
  line?: string;
  /** The first letter of the person who has it, in a round mark before the line. */
  initial?: string;
  band?: StageBand;
  /** roomy: 108 high (tablet, till); phone: 98 high. */
  density?: "roomy" | "phone";
  onPress?: () => void;
  demo?: KitDemo;
};

const GROUND: Record<StageWhose, string> = {
  mine: "bg-kit-table-mine text-kit-stage-ink",
  free: "bg-kit-table-free text-kit-stage-ink",
  other: "bg-kit-table-other text-kit-stage-ink",
  booked: "bg-kit-table-booked text-kit-bill shadow-kit-stage-booked",
  paid: "bg-kit-stage-raised text-kit-stage-ink shadow-kit-stage-paid",
  closed: "bg-kit-hatch text-kit-stage-ink-3",
};
const SMALL: Record<StageWhose, string> = {
  mine: "text-kit-stage-ink-4",
  free: "text-kit-table-free-ink",
  other: "text-kit-stage-ink-4",
  booked: "text-kit-bill",
  paid: "text-kit-stage-ink-3",
  closed: "text-kit-stage-ink-3",
};
const BAND: Record<StageBandKind, { icon: OperationalIconName; look: string; onOther: string }> = {
  late: { icon: "time", look: "bg-kit-late text-kit-late-ink", onOther: "text-kit-late-soft" },
  ready: { icon: "ready", look: "bg-kit-ready text-kit-ready-ink", onOther: "text-kit-ready-soft" },
  bill: { icon: "cashierReceipts", look: "bg-kit-bill text-kit-bill-ink", onOther: "text-kit-stage-ink" },
  send: { icon: "send", look: "bg-kit-send text-kit-send-ink", onOther: "text-kit-send" },
  guests: { icon: "staff", look: "bg-kit-send text-kit-send-ink", onOther: "text-kit-send" },
  paid: { icon: "done", look: "bg-kit-ready-soft text-kit-ready-soft-ink", onOther: "text-kit-ready-soft" },
};

export function StageTable({ name, kind = "table", whose, meta, line, initial, band, density = "roomy", onPress, demo }: StageTableProps) {
  const phone = density === "phone";
  const b = band ? BAND[band.kind] : null;
  // The band stays on one line (drawing .bn nowrap): when it is short the sign goes, then the minutes,
  // and only then may its words take a second line; a word is never broken or cut.
  const [bandRef, bandDrop] = useShorten<HTMLSpanElement>(3, `${band?.word ?? ""}|${band?.minutes ?? ""}|${density}`);
  const onOther = whose === "other";
  const label = [kind === "table" ? en.tile.table(name) : name, meta, line, band ? [band.word, band.minutes].filter(Boolean).join(" ") : ""]
    .filter(Boolean)
    .join(", ");
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={label}
      data-kit-part="stage-table"
      data-whose={whose}
      data-band={band?.kind ?? "none"}
      className={[
        "relative flex min-w-0 flex-col overflow-hidden text-left font-kit",
        phone
          ? "min-h-kit-stage-card-phone rounded-kit-stage-card-phone px-kit-9 pt-kit-8"
          : "min-h-kit-stage-card rounded-kit-stage-card px-kit-12 pt-kit-10",
        GROUND[whose],
        demo === "pressed" ? "scale-95" : "active:scale-95",
        "transition-transform duration-kit-press ease-kit",
        FOCUS,
        focusLook(demo),
        TAP,
      ].join(" ")}
    >
      <span className="flex items-baseline justify-between gap-kit-4">
        <b
          className={[
            "min-w-0 break-words",
            kind === "table" ? (phone ? "text-kit-stage-no-phone" : "text-kit-stage-no") : "text-kit-stage-tab-no",
          ].join(" ")}
        >
          {/* "Tab 203": the word and its number never part (review 3) */}
          {name.replace(/^(\S+) (\d+)/, "$1\u00a0$2")}
        </b>
        {meta ? <small className={["flex-none whitespace-nowrap text-kit-stage-meta", SMALL[whose]].join(" ")}>{meta}</small> : null}
      </span>
      {line ? (
        <span className={["mt-kit-3 flex min-w-0 items-center gap-kit-6 text-kit-stage-line", SMALL[whose]].join(" ")}>
          {initial ? (
            <i
              aria-hidden="true"
              className="flex h-kit-stage-avatar w-kit-stage-avatar flex-none items-center justify-center rounded-kit-full bg-kit-avatar-bg text-kit-stage-avatar not-italic text-kit-stage-ink"
            >
              {initial}
            </i>
          ) : null}
          <span className="min-w-0 break-words">{line}</span>
        </span>
      ) : null}
      {band && b ? (
        <span
          ref={bandRef}
          data-kit-part="stage-band"
          className={[
            "mt-auto flex items-center",
            phone ? "-mx-kit-9 min-h-kit-stage-band-phone gap-kit-4 pl-kit-8 pr-kit-7 text-kit-stage-band-phone" : "-mx-kit-12 min-h-kit-stage-band gap-kit-5 pl-kit-10 pr-kit-9 text-kit-stage-band",
            onOther ? `bg-kit-table-other-band ${b.onOther}` : b.look,
          ].join(" ")}
        >
          {phone || bandDrop >= 1 ? null : <KitIcon name={b.icon} size="inButton" />}
          <b className={bandDrop >= 3 ? "min-w-0" : "flex-none whitespace-nowrap"}>{band.word}</b>
          {band.minutes && bandDrop < 2 ? <small className={["ml-auto flex-none whitespace-nowrap", phone ? "text-kit-stage-band-min-phone" : "text-kit-stage-band-min"].join(" ")}>{band.minutes}</small> : null}
        </span>
      ) : null}
    </button>
  );
}

/** The last card of Yours and of Tabs: a new tab (drawing `.tbl.add`). */
export function StageAdd({ word, density = "roomy", onPress }: { word: string; density?: "roomy" | "phone"; onPress?: () => void }) {
  return (
    <button
      type="button"
      onClick={onPress}
      data-kit-part="stage-add"
      className={[
        "flex min-w-0 flex-col items-center justify-center gap-kit-4 font-kit text-kit-stage-line text-kit-stage-ink shadow-kit-stage-add",
        density === "phone" ? "h-kit-stage-card-phone rounded-kit-stage-card-phone" : "h-kit-stage-card rounded-kit-stage-card",
        FOCUS,
        TAP,
      ].join(" ")}
    >
      <KitIcon name="plus" />
      <b className="font-kit-bold">{word}</b>
    </button>
  );
}
