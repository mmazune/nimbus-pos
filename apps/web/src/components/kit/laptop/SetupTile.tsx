import type { ReactNode } from "react";

import { en } from "@/words/en";

import { FOCUS, MOTION } from "../states";

export type SetupTileProps = { name: string; line: string; onClick?: () => void; muted?: boolean };

/** A table in the floor set-up (drawing Manager-Floor): its number large, its seats under it. */
export function SetupTile({ name, line, onClick, muted = false }: SetupTileProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={en.tile.tableLine(name, line)}
      className={[
        "flex h-kit-tile-compact w-full flex-col items-start justify-between rounded-kit-tile-compact bg-kit-canvas p-kit-12 text-start font-kit", // it stands in a white card: white on white vanished (S0 part 8)
        muted ? "text-kit-muted" : "text-kit-text",
        "active:bg-kit-tonal",
        FOCUS,
        MOTION,
      ].join(" ")}
    >
      <span className="text-kit-h">{name}</span>
      <span className="text-kit-small text-kit-muted">{line}</span>
    </button>
  );
}

/** Pins the sheets of a long page to the viewport (the kit Sheet places itself against the nearest positioned box). */
export function SheetLayer({ children }: { children: ReactNode }) {
  return <div className="fixed inset-kit-0 z-20">{children}</div>;
}
