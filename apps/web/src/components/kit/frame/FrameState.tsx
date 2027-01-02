import type { OperationalIconName } from "@/components/pos-shell/role-icons";
import { en } from "@/words/en";

import { Button } from "../Button";
import { KitIcon } from "../KitIcon";

/**
 * S0 part 3: the five states a page can be in besides loaded, one part each, with words (app-kit §10).
 * loading: the final layout in quiet shapes (the screen passes them); after 8 s the screen shows failed.
 * empty: why, and one way forward. failed: what happened, what is safe, Try again, the last copy.
 * offline: no internet; what still works. alone: this machine cannot reach the others (V3-70).
 */
export type FrameStateKind = "loading" | "empty" | "failed" | "offline" | "alone" | "refused";

export type FrameStateProps = {
  kind: FrameStateKind;
  ground?: "page" | "stage";
  /** Overrides the plain words for this kind. */
  title?: string;
  body?: string;
  /** The way forward: Try again, Show all. */
  action?: { label: string; onPress: () => void };
  /** "Last copy from 20:10" */
  since?: string;
};

const LOOK: Record<FrameStateKind, { icon: OperationalIconName; title: string; body?: string; tint: string }> = {
  loading: { icon: "refresh", title: en.state.loading, tint: "bg-kit-tonal text-kit-primary" },
  empty: { icon: "search", title: en.state.empty, tint: "bg-kit-tonal text-kit-primary" },
  failed: { icon: "warning", title: en.state.failed, body: en.state.failedBody, tint: "bg-kit-red-t text-kit-red" },
  offline: { icon: "warning", title: en.state.offline, body: en.state.offlineBody, tint: "bg-kit-amber-t text-kit-amber" },
  alone: { icon: "workstation", title: en.state.alone, body: en.state.aloneBody, tint: "bg-kit-amber-t text-kit-amber" },
  refused: { icon: "lock", title: en.state.refused, body: en.state.refusedBody, tint: "bg-kit-tonal text-kit-primary" },
};

export function FrameState({ kind, ground = "page", title, body, action, since }: FrameStateProps) {
  const l = LOOK[kind];
  const stage = ground === "stage";
  return (
    <div
      role={kind === "failed" || kind === "alone" ? "alert" : "status"}
      data-kit-part="frame-state"
      data-state={kind}
      className="flex flex-col items-center gap-kit-12 px-kit-24 py-kit-32 text-center font-kit"
    >
      <span className={["flex h-kit-section w-kit-section items-center justify-center rounded-kit-full", l.tint].join(" ")}>
        <KitIcon name={l.icon} size="bar" />
      </span>
      <b className={["text-balance text-kit-h", stage ? "text-kit-stage-ink" : "text-kit-page-ink"].join(" ")}>{title ?? l.title}</b>
      {body ?? l.body ? <p className={["max-w-kit-sheet-mid text-pretty text-kit-body", stage ? "text-kit-stage-ink-2" : "text-kit-page-ink-2"].join(" ")}>{body ?? l.body}</p> : null}
      {since ? <small className={["text-kit-small", stage ? "text-kit-stage-ink-2" : "text-kit-page-ink-2"].join(" ")}>{en.state.lastCopy(since)}</small> : null}
      {action ? (
        <Button tone="tonal" onClick={action.onPress}>
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}
