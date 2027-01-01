import { useState, type ReactNode } from "react";

import { useBox } from "@/lib/use-box";
import { en } from "@/words/en";

import { Button } from "../Button";
import { KitIcon } from "../KitIcon";
import { Pill, type PillTone } from "../Pill";
import { FOCUS, TAP } from "../states";

/**
 * S0 part 5: the page parts (the office ground: white, no grey; drawing dash.js, office.js, desk.css).
 * Each takes plain data and calls back; none asks the API.
 */

/** The lead card: the one number of the page on deep blue, what it means in a sentence, its clock. */
export function LeadCard({ label, value, line, clock, aside }: { label: string; value: string; line: string; clock: string; aside?: ReactNode }) {
  return (
    <section data-kit-part="lead-card" className="flex flex-col gap-kit-8 rounded-kit-page-card bg-kit-lead p-kit-22 font-kit text-kit-stage-ink">
      <span className="text-kit-label text-kit-stage-ink-3">{label}</span>
      <b className="text-kit-big tabular-nums">{value}</b>
      <p className="text-kit-body text-kit-stage-ink-4">{line}</p>
      <small className="text-kit-small text-kit-stage-ink-2">{clock}</small>
      {aside}
    </section>
  );
}

/** A tile: a label and one number, its clock; tapping it opens its rows. */
export function PageTile({ label, value, clock, tone, onOpen }: { label: string; value: string; clock?: string; tone?: PillTone; onOpen?: () => void }) {
  const inner = (
    <>
      <span className="text-kit-sup text-kit-page-ink-2">{label}</span>
      <b className="text-kit-stat tabular-nums text-kit-page-ink">{value}</b>
      {clock ? <small className="text-kit-small text-kit-page-ink-2">{clock}</small> : null}
      {tone ? <span className="sr-only">{tone}</span> : null}
    </>
  );
  const cls = "flex min-h-kit-tile min-w-0 flex-col items-start gap-kit-4 rounded-kit-page-card bg-kit-card p-kit-22 text-left font-kit shadow-kit-raised";
  return onOpen ? (
    <button type="button" data-kit-part="page-tile" onClick={onOpen} className={[cls, FOCUS, TAP].join(" ")}>
      {inner}
    </button>
  ) : (
    <div data-kit-part="page-tile" className={cls}>
      {inner}
    </div>
  );
}

export type Need = { id: string; title: string; line: string; tone: PillTone; word: string; action: string };

/** Needs you: the few things only this person can settle, each with its one action; the rest counted. */
export function NeedsYou({ needs, others = 0, onAct, onAll }: { needs: readonly Need[]; others?: number; onAct?: (id: string) => void; onAll?: () => void }) {
  return (
    <section data-kit-part="needs-you" aria-label={en.page.needsYou} className="rounded-kit-card bg-kit-card font-kit shadow-kit-raised">
      <header className="flex items-center gap-kit-8 px-kit-16 pb-kit-8 pt-kit-14">
        <h2 className="text-kit-h text-kit-page-ink">{en.page.needsYou}</h2>
        <span className="ml-auto text-kit-sup text-kit-page-ink-2 tabular-nums">{needs.length}</span>
      </header>
      {needs.map((n) => (
        <div key={n.id} className="flex min-h-kit-row items-center gap-kit-12 px-kit-16 py-kit-8 shadow-kit-line-top">
          <div className="min-w-0 flex-1">
            <p className="text-kit-row text-kit-page-ink">{n.title}</p>
            <p className="text-kit-sup text-kit-page-ink-2">{n.line}</p>
          </div>
          <Pill tone={n.tone}>{n.word}</Pill>
          <Button tone="tonal" size="laptop" onClick={() => onAct?.(n.id)}>
            {n.action}
          </Button>
        </div>
      ))}
      {others ? (
        <button type="button" onClick={onAll} className={["flex min-h-kit-target w-full items-center gap-kit-8 px-kit-16 text-kit-sup text-kit-page-link shadow-kit-line-top", FOCUS, TAP].join(" ")}>
          {en.page.waitForOthers(others)}
          <KitIcon name="caretRight" size="inButton" />
        </button>
      ) : null}
    </section>
  );
}

export type FitColumn = { key: string; label: string; width: number; keep: number; align?: "start" | "end"; strong?: boolean };
export type FitRow = { id: string; label: string; cells: Record<string, ReactNode> };

/**
 * A table whose columns leave one by one as its box narrows, the least needed first (`keep` 1 stays
 * longest). The whole row is the thing pressed, at least 44 high (GAPS G9-25). What left is said.
 */
export function FitTable({ label, columns, rows, onOpen, current }: { label: string; columns: readonly FitColumn[]; rows: readonly FitRow[]; onOpen?: (id: string) => void; current?: string }) {
  const [ref, box] = useBox<HTMLDivElement>();
  const order = [...columns].sort((a, b) => a.keep - b.keep);
  const shown: FitColumn[] = [];
  let used = 32;
  for (const c of order) {
    if (box.width && used + c.width > box.width && shown.length) break;
    shown.push(c);
    used += c.width;
  }
  const cols = columns.filter((c) => shown.includes(c));
  const gone = columns.length - cols.length;
  const template = cols.map((c, i) => (i === 0 ? `minmax(${c.width}px, 2fr)` : `minmax(${c.width}px, 1fr)`)).join(" ");
  return (
    <div ref={ref} data-kit-part="fit-table" data-shown={cols.length} className="min-w-0 rounded-kit-card bg-kit-card font-kit shadow-kit-raised">
      <div role="table" aria-label={label} aria-rowcount={rows.length}>
        <div role="row" className="grid items-center gap-kit-12 px-kit-16 text-kit-label text-kit-page-ink-2 shadow-kit-line-bottom" style={{ gridTemplateColumns: template, minHeight: "var(--kit-size-target)" }}>
          {cols.map((c) => (
            <span key={c.key} role="columnheader" className={["whitespace-nowrap", c.align === "end" ? "text-right" : ""].join(" ")}>
              {c.label}
            </span>
          ))}
        </div>
        {rows.map((r) => (
          <div
            key={r.id}
            role="row"
            aria-label={r.label}
            aria-current={current === r.id ? "true" : undefined}
            data-row={r.id}
            tabIndex={onOpen ? 0 : undefined}
            onClick={onOpen ? () => onOpen(r.id) : undefined}
            onKeyDown={onOpen ? (e) => e.key === "Enter" && onOpen(r.id) : undefined}
            className={[
              "grid min-h-kit-target items-center gap-kit-12 px-kit-16 text-kit-body text-kit-page-ink shadow-kit-line-bottom",
              onOpen ? `cursor-pointer active:bg-kit-page-tint ${FOCUS} ${TAP}` : "",
              current === r.id ? "bg-kit-page-tint" : "",
            ].join(" ")}
            style={{ gridTemplateColumns: template }}
          >
            {cols.map((c) => (
              <span key={c.key} role="cell" className={["min-w-0 break-words tabular-nums", c.align === "end" ? "text-right" : "", c.strong ? "font-kit-bold" : ""].join(" ")}>
                {r.cells[c.key]}
              </span>
            ))}
          </div>
        ))}
      </div>
      {gone ? <p className="px-kit-16 py-kit-8 text-kit-small text-kit-page-ink-2">{en.page.columnsLeft(gone)}</p> : null}
    </div>
  );
}

/** A tick box: 44 high with its words, the box itself 24. */
export function TickBox({ label, line, checked, onChange, disabled }: { label: string; line?: string; checked: boolean; onChange?: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label data-kit-part="tick-box" className={["flex min-h-kit-target items-center gap-kit-12 font-kit", disabled ? "opacity-kit-second-line" : "cursor-pointer"].join(" ")}>
      <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange?.(e.target.checked)} />
      <span
        aria-hidden="true"
        className={[
          "flex h-kit-badge w-kit-badge flex-none items-center justify-center rounded-kit-badge peer-focus-visible:shadow-kit-focus",
          checked ? "bg-kit-primary text-kit-on-primary" : "bg-kit-page-field shadow-kit-stage-add",
        ].join(" ")}
      >
        {checked ? <KitIcon name="success" size="inButton" /> : null}
      </span>
      <span className="min-w-0">
        <span className="block text-kit-body text-kit-page-ink">{label}</span>
        {line ? <span className="block text-kit-sup text-kit-page-ink-2">{line}</span> : null}
      </span>
    </label>
  );
}

export type Right = { key: string; label: string; line?: string; locked?: string };

/** "What each role may do": the rights of one role as tick boxes, in groups, what a tick opens said. */
export function RightsList({ role, groups, value, onChange }: { role: string; groups: readonly { name: string; rights: readonly Right[] }[]; value: ReadonlySet<string>; onChange?: (key: string, on: boolean) => void }) {
  return (
    <section data-kit-part="rights-list" aria-label={`${en.page.mayDo}: ${role}`} className="rounded-kit-card bg-kit-card p-kit-16 font-kit shadow-kit-raised">
      <h2 className="text-kit-h text-kit-page-ink">{en.page.mayDo}</h2>
      <p className="text-kit-sup text-kit-page-ink-2">{role}</p>
      {groups.map((g) => (
        <fieldset key={g.name} className="mt-kit-12">
          <legend className="text-kit-label text-kit-page-ink-2">{g.name}</legend>
          {g.rights.map((r) => (
            <TickBox key={r.key} label={r.label} line={r.locked ?? r.line} checked={value.has(r.key)} disabled={Boolean(r.locked)} onChange={(v) => onChange?.(r.key, v)} />
          ))}
        </fieldset>
      ))}
    </section>
  );
}

/** One toast region per page, at the top; taps pass through its empty parts. */
export function ToastRegion({ toasts, onUndo, onClose }: { toasts: readonly { id: string; text: string; undo?: boolean; bad?: boolean }[]; onUndo?: (id: string) => void; onClose?: (id: string) => void }) {
  return (
    <div data-kit-part="toast-region" aria-live="polite" className="pointer-events-none flex flex-col items-center gap-kit-8 p-kit-12 font-kit">
      {toasts.map((t) => (
        <div key={t.id} role={t.bad ? "alert" : "status"} className={["pointer-events-auto flex min-h-kit-target items-center gap-kit-12 rounded-kit-control px-kit-16 text-kit-body shadow-kit-up", t.bad ? "bg-kit-red text-kit-stage-ink" : "bg-kit-page-ink text-kit-stage-ink"].join(" ")}>
          <span>{t.text}</span>
          {t.undo ? (
            <button type="button" onClick={() => onUndo?.(t.id)} className={["min-h-kit-target px-kit-8 font-kit-bold text-kit-stage-ink-3", FOCUS].join(" ")}>
              {en.page.undo}
            </button>
          ) : null}
          {t.bad ? (
            <button type="button" aria-label={en.frame.close} onClick={() => onClose?.(t.id)} className={["flex min-h-kit-target min-w-kit-target items-center justify-center", FOCUS].join(" ")}>
              <KitIcon name="close" size="inButton" />
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/** The gallery's own state for a tick list. */
export function useTicks(start: readonly string[]) {
  const [v, setV] = useState<Set<string>>(new Set(start));
  return [v, (k: string, on: boolean) => setV((s) => { const n = new Set(s); if (on) n.add(k); else n.delete(k); return n; })] as const;
}
