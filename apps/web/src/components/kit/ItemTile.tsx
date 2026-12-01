import { Pill } from "./Pill";
import { FOCUS, MOTION, TAP, focusLook, type KitDemo } from "./states";

export type ItemTileProps = {
  name: string;
  /** Grouped shillings, e.g. "28,000". */
  price: string;
  /** A counted-down number: shown as an amber "3 left". */
  left?: number;
  /** Stock says none left but the venue only warns (T9 WARN): an amber "Check stock"; it still sells. */
  check?: boolean;
  /** T11: the usual price, struck, beside an offer price ("22,000"). */
  was?: string;
  /** T11: the offer's word on the tile ("Happy hour"). */
  offer?: string;
  /** Sold out: greyed, the price replaced by "Sold out". */
  soldOut?: boolean;
  /** When it was marked sold out, "19:40": the tile reads "Sold out since 19:40". */
  soldOutSince?: string;
  onClick?: () => void;
  demo?: KitDemo;
};

/** A 96 px menu item on the order screen. */
export function ItemTile({ name, price, left, check = false, was, offer, soldOut = false, soldOutSince, onClick, demo }: ItemTileProps) {
  const soldWords = soldOutSince ? `Sold out since ${soldOutSince}` : "Sold out";
  return (
    <button
      type="button"
      onClick={onClick}
      // T11: a sold-out tile is not disabled: tapping it says why and since when.
      data-item-state={soldOut ? "soldOut" : check ? "check" : left !== undefined ? "left" : "available"}
      aria-label={[name, soldOut ? soldWords : price, !soldOut && check ? "Check stock" : !soldOut && left !== undefined ? `${left} left` : "", !soldOut && offer ? `${offer}, usually ${was ?? ""}` : ""].filter(Boolean).join(", ")}
      className={[
        "flex h-kit-item w-full min-w-0 flex-col justify-between rounded-kit-control px-kit-14 py-kit-12 text-left font-kit",
        soldOut
          ? "bg-kit-neutral-t text-kit-muted"
          : demo === "pressed"
            ? "bg-kit-canvas text-kit-text shadow-kit-small"
            : "bg-kit-card text-kit-text shadow-kit-small active:bg-kit-canvas",
        FOCUS,
        focusLook(demo),
        MOTION,
        TAP,
      ].join(" ")}
    >
      <span className="text-kit-item">{name}</span>
      <span className="flex items-center justify-between gap-kit-6 text-kit-sup text-kit-muted">
        <span className="flex min-w-0 items-baseline gap-kit-6">
          {soldOut ? soldWords : price}
          {/* A phone's tile has room for the price and the word, not the usual price too. */}
          {!soldOut && was ? <s className="hidden text-kit-small sm:inline">{was}</s> : null}
        </span>
        {!soldOut && check ? <Pill tone="amber">Check stock</Pill> : !soldOut && left !== undefined ? <Pill tone="amber">{`${left} left`}</Pill> : !soldOut && offer ? <Pill tone="green">{offer}</Pill> : null}
      </span>
    </button>
  );
}
