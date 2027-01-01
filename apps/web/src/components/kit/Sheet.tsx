import { useEffect, type ReactNode } from "react";

import { en } from "@/words/en";

import { RoundAction } from "./Button";
import { Text } from "./Text";

export type SheetPlacement = "bottom" | "middle" | "wide" | "side";

const PLACE: Record<SheetPlacement, string> = {
  // phone: rises from the bottom with 28 px top corners and a grab handle
  bottom: "inset-x-kit-0 bottom-kit-0 max-h-kit-sheet-max rounded-t-kit-sheet px-kit-20 pb-kit-24 pt-kit-10",
  // terminal or tablet: a 500 px sheet in the middle of the screen, rounded all round, 20 px clear of
  // every edge (drawing app.css .sheet; only a phone's sheet rises from the bottom)
  middle: "inset-kit-0 m-auto h-fit max-h-kit-sheet-fit w-kit-sheet-centre max-w-kit-sheet-fit rounded-kit-sheet-mid shadow-kit-sheet-mid px-kit-24 pb-kit-20 pt-kit-22",
  // terminal or tablet: the same, 660 px wide (.sheet.wide)
  wide: "inset-kit-0 m-auto h-fit max-h-kit-sheet-fit w-kit-sheet-wide max-w-kit-sheet-fit rounded-kit-sheet-mid shadow-kit-sheet-mid px-kit-24 pb-kit-20 pt-kit-22",
  // laptop: a 440 px side panel under the 60 px top bar
  side: "bottom-kit-0 right-kit-0 top-kit-app-bar w-kit-sheet-side max-w-full rounded-tl-kit-sheet px-kit-24 pb-kit-24 pt-kit-20",
};

export type SheetProps = {
  placement: SheetPlacement;
  title: string;
  /** One short line under the title. */
  summary?: string;
  onClose: () => void;
  /** The one filled button and a text Cancel, at the foot. */
  footer?: ReactNode;
  children?: ReactNode;
};

/**
 * A sheet over a flat dim (no blur). Positioned against the nearest positioned
 * ancestor — the screen frame. Escape closes it. Never a sheet from a sheet.
 */
export function Sheet({ placement, title, summary, onClose, footer, children }: SheetProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      {/* the drawing's laptop panel dims the page under the top bar only, and lightly (shell.css .scrim at 760 and up) */}
      <div className={placement === "side" ? "absolute inset-x-kit-0 bottom-kit-0 top-kit-app-bar bg-kit-scrim-light" : "absolute inset-kit-0 bg-kit-scrim"} aria-hidden="true" onClick={onClose} />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={["absolute flex flex-col gap-kit-16 bg-kit-card font-kit", placement === "bottom" || placement === "side" ? "shadow-kit-up" : "", PLACE[placement]].join(" ")}
      >
        {placement !== "bottom" ? null : (
          <span className="h-kit-grab-h w-kit-grab-w self-center rounded-kit-grab bg-kit-line" aria-hidden="true" />
        )}
        <div className="flex items-center gap-kit-12">
          <div className="min-w-0 flex-1">
            <Text variant="h" as="h2">
              {title}
            </Text>
            {summary ? (
              <Text variant="sup" tone="muted">
                {summary}
              </Text>
            ) : null}
          </div>
          <RoundAction icon="close" label={en.frame.close} size="small" tone="field" onClick={onClose} />
        </div>
        {/* A long sheet scrolls its body; the title and the footer stay in view. */}
        {children ? <div className="flex min-h-kit-0 flex-1 flex-col gap-kit-16 overflow-y-auto pb-kit-4">{children}</div> : null}
        {footer ? <div className="flex flex-none items-center gap-kit-12" data-sheet-foot>{footer}</div> : null}
      </section>
    </>
  );
}
