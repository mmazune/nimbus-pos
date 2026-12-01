import { FOCUS, MOTION } from "../states";

export type ShareRowProps = {
  title: string;
  line?: string;
  value: string;
  /** 0 to 100: this row's share of the largest. */
  share: number;
  onClick?: () => void;
};

/** A row with a figure and a bar under it (drawing Owner-Phone-Today: each branch's sales). */
export function ShareRow({ title, line, value, share, onClick }: ShareRowProps) {
  const width = `${Math.max(0, Math.min(100, Math.round(share)))}%`;
  const body = (
    <>
      <span className="flex w-full items-start justify-between gap-kit-12">
        <span className="flex min-w-0 flex-col">
          <span className="break-words text-kit-body font-kit-bold text-kit-text">{title}</span>
          {line ? <span className="text-kit-sup text-kit-muted">{line}</span> : null}
        </span>
        <span className="whitespace-nowrap text-kit-body font-kit-bold text-kit-text">{value}</span>
      </span>
      <span aria-hidden="true" className="block h-kit-progress w-full rounded-kit-progress bg-kit-tonal">
        <span className="block h-kit-progress rounded-kit-progress bg-kit-primary" style={{ width }} />
      </span>
    </>
  );
  const cls = "flex w-full flex-col gap-kit-8 px-kit-16 py-kit-12 text-start font-kit";
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} active:bg-kit-canvas ${FOCUS} ${MOTION}`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}
