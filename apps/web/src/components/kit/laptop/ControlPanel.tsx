import type { ReactNode } from "react";

import { FOCUS } from "../states";

export type Crumb = { label: string; onClick?: () => void };

export type ControlPanelProps = {
  /** The trail before the title: "Menu ›", "Tapas Downtown ›". Each may go back. */
  trail?: readonly Crumb[];
  title: string;
  /** One quiet line beside the title: a count or "as at 19:42". */
  meta?: string;
  /** A pill beside the title (the record's state). */
  status?: ReactNode;
  /** On the right: a search field, then tonal buttons, then the one filled button. */
  actions?: ReactNode;
};

/**
 * The row under the laptop top bar (drawings Manager-Today, Manager-Item): the
 * trail, the title at 17/24 bold, one quiet line, and the screen's actions on
 * the right. White, with a hairline under it.
 */
export function ControlPanel({ trail, title, meta, status, actions }: ControlPanelProps) {
  return (
    <div className="flex min-h-kit-row flex-none flex-wrap items-center gap-kit-12 bg-kit-card px-kit-32 py-kit-10 shadow-kit-line-bottom font-kit">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-kit-8">
        {trail?.map((c, i) =>
          c.onClick ? (
            <button
              key={i}
              type="button"
              onClick={c.onClick}
              className={`min-h-kit-target min-w-kit-target whitespace-nowrap rounded-kit-control text-kit-sup text-kit-muted hover:text-kit-text ${FOCUS}`}
            >
              {c.label} ›
            </button>
          ) : (
            <span key={i} className="whitespace-nowrap text-kit-sup text-kit-muted">
              {c.label} ›
            </span>
          ),
        )}
        <h1 className="text-kit-row text-kit-text">{title}</h1>
        {status}
        {meta ? <span className="text-kit-sup text-kit-muted">{meta}</span> : null}
      </div>
      {actions ? <div className="flex flex-none flex-wrap items-center gap-kit-12">{actions}</div> : null}
    </div>
  );
}
