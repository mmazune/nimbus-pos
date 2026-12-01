import { FOCUS, MOTION, TAP, focusLook, type KitDemo } from "./states";

export type KeyProps = {
  /** "1" … "9", "0", "000". */
  label: string;
  /** Accessible name when the face is not a digit, e.g. "Delete". */
  name?: string;
  disabled?: boolean;
  onPress?: () => void;
  demo?: KitDemo;
  /** "pin": the 76 px key of the PIN pads (T7 drawings); default the 100 px Cashier-Pay key. */
  size?: "pay" | "pin";
};

/** A 100 px keypad key (Cashier-Pay). */
export function Key({ label, name, disabled, onPress, demo, size = "pay" }: KeyProps) {
  return (
    <button
      type="button"
      aria-label={name}
      disabled={disabled}
      onClick={onPress}
      className={[
        "flex w-full min-w-0 items-center justify-center rounded-kit-control text-center font-kit",
        /^\d+$/.test(label) || label === "⌫" ? "text-kit-key" : "text-kit-option",
        size === "pin" ? "h-kit-key-pin" : "h-kit-key",
        disabled
          ? "bg-kit-neutral-t text-kit-muted cursor-not-allowed"
          : demo === "pressed"
            ? size === "pin" ? "bg-kit-tonal text-kit-text shadow-kit-small" : "bg-kit-canvas text-kit-text shadow-kit-small"
            : size === "pin"
              ? // T11: PIN pads sit on white sheets and cards; their keys take the page's grey (the drawings).
                "bg-kit-canvas text-kit-text shadow-kit-small active:bg-kit-tonal"
              : "bg-kit-card text-kit-text shadow-kit-small active:bg-kit-canvas",
        FOCUS,
        focusLook(demo),
        MOTION,
        TAP,
      ].join(" ")}
    >
      {label}
    </button>
  );
}
