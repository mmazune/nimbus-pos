import type { ReactNode } from "react";

import { en } from "@/words/en";

import { KitIcon } from "../KitIcon";
import { FOCUS } from "../states";

export type SidePanelProps = {
  title: string;
  /** One line under the title. */
  line?: string;
  /** A pill on the right of the title. */
  status?: ReactNode;
  onClose?: () => void;
  /** The record's actions at the foot: [tonal] [filled]. */
  footer?: ReactNode;
  children?: ReactNode;
};

/**
 * The white panel beside a laptop list (drawings Manager-Approvals,
 * Accountant-Costs): the chosen row's record with its actions, so the person
 * never loses their place. On a phone it is the record screen itself.
 */
export function SidePanel({ title, line, status, onClose, footer, children }: SidePanelProps) {
  return (
    <aside
      aria-label={title}
      className="flex flex-col gap-kit-16 rounded-kit-card-lg bg-kit-card p-kit-20 shadow-kit-raised font-kit"
    >
      <div className="flex items-start gap-kit-12">
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="break-words text-kit-h text-kit-text">{title}</h2>
          {line ? <p className="text-kit-sup text-kit-muted">{line}</p> : null}
        </div>
        {status}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label={en.frame.close}
            className={`flex h-kit-target w-kit-target flex-none items-center justify-center rounded-kit-full bg-kit-tonal text-kit-primary ${FOCUS}`}
          >
            <KitIcon name="close" />
          </button>
        ) : null}
      </div>
      {children}
      {footer ? <div className="flex gap-kit-8">{footer}</div> : null}
    </aside>
  );
}

/** A label and a value on one line inside a panel or a card ("Value · UGX 24,000"). */
export function Fact({ label, value, strong = true }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-kit-12 py-kit-8">
      <span className="text-kit-sup text-kit-muted">{label}</span>
      <span className={`break-words text-end text-kit-body text-kit-text ${strong ? "font-kit-bold" : ""}`}>{value}</span>
    </div>
  );
}
