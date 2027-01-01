import { en } from "@/words/en";

import { Key } from "./Key";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"] as const;

export type PinDotsProps = {
  /** How many digits the PIN has (from the server where it says; else the longest allowed). */
  length: number;
  /** How many are typed. The digits themselves never reach this piece. */
  filled: number;
  /** A wrong try: the typed dots turn red (kit.css `.pin.bad`). */
  bad?: boolean;
};

/** PIN dots (kit.css `.pin`, T7): grey, navy when typed, red after a wrong try. */
export function PinDots({ length, filled, bad = false }: PinDotsProps) {
  return (
    <div className="flex justify-center gap-kit-16" role="img" aria-label={`${filled} of ${length} digits typed`} data-pin-dots data-pin-bad={bad ? "" : undefined}>
      {Array.from({ length }, (_, i) => (
        <i
          key={i}
          className={[
            "block h-kit-pin-dot w-kit-pin-dot rounded-kit-full",
            i < filled ? (bad ? "bg-kit-red" : "bg-kit-primary") : "bg-kit-tonal-2",
          ].join(" ")}
        />
      ))}
    </div>
  );
}

export type PinKeysProps = {
  onDigit: (d: string) => void;
  onBack: () => void;
  onClear: () => void;
  disabled?: boolean;
};

/** The 3 × 4 PIN keypad: 1–9, Clear, 0, delete (a backspace mark, T7 decision 5). */
export function PinKeys({ onDigit, onBack, onClear, disabled }: PinKeysProps) {
  return (
    // White keys on the page's grey (the drawings), also when the pad sits on a white sheet or card.
    <div className="grid grid-cols-3 gap-kit-8 rounded-kit-control bg-kit-canvas p-kit-8" data-pin-keys>
      {KEYS.map((k) => (
        <Key
          key={k}
          label={k === "back" ? en.pin.back : k === "clear" ? en.pin.clear : k}
          name={k === "back" ? en.pin.deleteOne : k === "clear" ? en.pin.clearAll : undefined}
          disabled={disabled}
          size="pin"
          onPress={() => (k === "back" ? onBack() : k === "clear" ? onClear() : onDigit(k))}
        />
      ))}
    </div>
  );
}
