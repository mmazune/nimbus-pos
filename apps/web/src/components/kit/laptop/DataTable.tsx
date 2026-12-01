import type { ReactNode } from "react";

import { FOCUS, MOTION } from "../states";

export type DataColumn = {
  key: string;
  label: string;
  /** Share of the width, in twelfths. */
  span: 1 | 2 | 3 | 4 | 5 | 6;
  align?: "start" | "end";
  /** The first column is bold. */
  strong?: boolean;
};

export type DataRow = {
  id: string;
  /** Accessible name of the row. */
  label: string;
  cells: Record<string, ReactNode>;
};

export type DataTableProps = {
  label: string;
  columns: readonly DataColumn[];
  rows: readonly DataRow[];
  currentId?: string;
  onOpen?: (id: string) => void;
  empty?: ReactNode;
};

const SPAN: Record<DataColumn["span"], string> = {
  1: "col-span-1",
  2: "col-span-2",
  3: "col-span-3",
  4: "col-span-4",
  5: "col-span-5",
  6: "col-span-6",
};

/**
 * A laptop table inside one card (drawing Manager-Menu-List): a 44 px header,
 * 56 px rows, the first column bold, numbers to the right, a pill where a state
 * is shown, no stripes. A row opens its record. Cells wrap; nothing scrolls
 * sideways. Spans add up to 12.
 */
export function DataTable({ label, columns, rows, currentId, onOpen, empty }: DataTableProps) {
  return (
    <section aria-label={label} className="overflow-hidden rounded-kit-card-lg bg-kit-card shadow-kit-raised font-kit">
      <div role="row" className="grid min-h-kit-target grid-cols-12 items-center gap-kit-12 px-kit-16 shadow-kit-line-bottom">
        {columns.map((c) => (
          <span
            key={c.key}
            role="columnheader"
            className={`${SPAN[c.span]} text-kit-small font-kit-semibold text-kit-muted ${c.align === "end" ? "text-end" : ""}`}
          >
            {c.label}
          </span>
        ))}
      </div>
      {rows.length === 0 && empty ? <div className="p-kit-20">{empty}</div> : null}
      {rows.map((r) => {
        const on = r.id === currentId;
        const cells = columns.map((c) => (
          <span
            key={c.key}
            className={[
              SPAN[c.span],
              "break-words text-kit-cell",
              c.strong ? "font-kit-bold text-kit-text" : "text-kit-text",
              c.align === "end" ? "text-end" : "",
            ].join(" ")}
          >
            {r.cells[c.key]}
          </span>
        ));
        const cls = [
          "grid w-full min-h-kit-cell grid-cols-12 items-center gap-kit-12 px-kit-16 py-kit-8 text-start shadow-kit-line-bottom",
          on ? "bg-kit-canvas" : "",
        ].join(" ");
        return onOpen ? (
          <button
            key={r.id}
            type="button"
            aria-label={r.label}
            aria-current={on ? "true" : undefined}
            data-row={r.id}
            onClick={() => onOpen(r.id)}
            className={`${cls} hover:bg-kit-canvas ${FOCUS} ${MOTION}`}
          >
            {cells}
          </button>
        ) : (
          <div key={r.id} role="row" aria-label={r.label} data-row={r.id} className={cls}>
            {cells}
          </div>
        );
      })}
    </section>
  );
}
