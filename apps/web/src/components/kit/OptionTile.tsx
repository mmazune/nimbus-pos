import type { OperationalIconName } from "@/components/pos-shell/role-icons";

import { KitIcon } from "./KitIcon";
import { FOCUS, MOTION, TAP, focusLook, type KitDemo } from "./states";

export type OptionTileProps = {
  label: string;
  /** 64 px tile: a second line under the word. */
  second?: string;
  /** 96 px tile: an icon over the word (and an optional second line). */
  icon?: OperationalIconName;
  current?: boolean;
  /** One of several picks (T7 decision 9): chosen shows a check on a deeper tint, never navy, so the
   * screen's one filled button stays alone. */
  pick?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  demo?: KitDemo;
};

/** A short choice in a grid: 48 plain, 64 with a second line, 96 with an icon. The chosen one filled navy. */
export function OptionTile({ label, second, icon, current = false, pick = false, disabled, onClick, demo }: OptionTileProps) {
  // a minimum, never a fixed height: a tile grows with words that wrap (review 3: words cut at 390)
  const height = icon ? "min-h-kit-option-xl gap-kit-4 py-kit-2" : second ? "min-h-kit-option-tall py-kit-6" : "min-h-kit-option gap-kit-6 py-kit-6";
  const type = icon ? "text-kit-action" : "text-kit-option";
  return (
    <button
      type="button"
      aria-pressed={current}
      disabled={disabled}
      onClick={onClick}
      className={[
        "flex w-full min-w-0 items-center justify-center rounded-kit-seg px-kit-8 text-center font-kit",
        icon || second ? "flex-col" : "text-balance leading-tight",
        height,
        type,
        disabled
          ? "bg-kit-neutral-t text-kit-muted cursor-not-allowed"
          : current && pick
            ? "bg-kit-tonal-2 text-kit-primary font-kit-bold shadow-kit-focus"
            : current
            ? "bg-kit-primary text-kit-on-primary font-kit-bold"
            : demo === "pressed"
              ? "bg-kit-tonal-2 text-kit-primary"
              : "bg-kit-tonal text-kit-primary active:bg-kit-tonal-2",
        FOCUS,
        focusLook(demo),
        MOTION,
        TAP,
      ].join(" ")}
    >
      {icon ? <KitIcon name={icon} size="bar" current={current} /> : null}
      {current && pick ? (
        <span className="flex items-center gap-kit-4">
          <KitIcon name="done" size="inButton" />
          <span>{label}</span>
        </span>
      ) : (
        <span>{label}</span>
      )}
      {second ? <span className="text-kit-small font-kit-regular opacity-kit-second-line">{second}</span> : null}
    </button>
  );
}
