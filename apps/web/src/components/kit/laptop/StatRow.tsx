import { FOCUS } from "../states";

export type Stat = {
  key: string;
  label: string;
  value: string;
  line?: string;
  /** The tile opens its rows. */
  onClick?: () => void;
};

/**
 * Up to four tiles in one card (drawing Manager-Today): a 14 px label, one
 * 26 px number, one quiet line. Hair dividers between tiles; on a phone two
 * per row.
 */
export function StatRow({ stats, label }: { stats: readonly Stat[]; label: string }) {
  return (
    <section
      aria-label={label}
      className="grid grid-cols-2 overflow-hidden rounded-kit-card-lg bg-kit-card shadow-kit-raised font-kit lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none"
    >
      {stats.map((s, i) => {
        const body = (
          <>
            <span className="text-kit-sup text-kit-muted">{s.label}</span>
            <span className="break-words text-kit-stat text-kit-text">{s.value}</span>
            {s.line ? <span className="text-kit-sup text-kit-muted">{s.line}</span> : null}
          </>
        );
        const edge = i > 0 ? "shadow-kit-line-left" : "";
        return s.onClick ? (
          <button
            key={s.key}
            type="button"
            onClick={s.onClick}
            data-stat={s.key}
            className={`flex min-h-kit-action flex-col items-start gap-kit-2 p-kit-16 text-start hover:bg-kit-canvas ${edge} ${FOCUS}`}
          >
            {body}
          </button>
        ) : (
          <div key={s.key} data-stat={s.key} className={`flex flex-col gap-kit-2 p-kit-16 ${edge}`}>
            {body}
          </div>
        );
      })}
    </section>
  );
}
