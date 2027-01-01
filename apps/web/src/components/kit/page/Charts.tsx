import { useId, useState, type ReactNode } from "react";

import { useBox } from "@/lib/use-box";
import { en } from "@/words/en";

import { FOCUS, TAP } from "../states";

/**
 * S0 part 5: the charts of the drawing (design/venue/charts.js, shell.js waffle, acc.js bridge, dash.js
 * heat) as parts. Each draws into the width of its own box, says in one sentence what it shows for a
 * reader who cannot see it, and has its numbers as a table beside it. This moment is orange and nothing
 * else is; hatched is short of the usual; pale is still to come. Colours are chart tokens only.
 */
export type Point = { label: string; value: number; usual?: number; now?: boolean; toCome?: boolean };

type Frame = { title: string; sentence: string; table: { head: readonly string[]; rows: readonly (readonly string[])[] } };

function ChartFrame({ title, sentence, table, kind, children }: Frame & { kind: string; children: ReactNode }) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  return (
    <figure data-kit-part={`chart-${kind}`} className="m-kit-0 flex min-w-0 flex-col gap-kit-8 rounded-kit-card bg-kit-card p-kit-16 font-kit shadow-kit-raised" aria-labelledby={`${id}-t`} aria-describedby={`${id}-s`}>
      <div className="flex items-start gap-kit-8">
        <figcaption id={`${id}-t`} className="min-w-0 flex-1 text-kit-row text-kit-page-ink">
          {title}
        </figcaption>
        <button type="button" aria-pressed={asTable} onClick={() => setAsTable((v) => !v)} className={["min-h-kit-target whitespace-nowrap rounded-kit-control px-kit-10 text-kit-sup text-kit-page-link", FOCUS, TAP].join(" ")}>
          {asTable ? en.page.hideTable : en.page.showTable}
        </button>
      </div>
      <p id={`${id}-s`} className="text-kit-sup text-kit-page-ink-2">
        {sentence}
      </p>
      <div aria-hidden={asTable ? undefined : "true"} className={asTable ? "hidden" : ""}>
        {children}
      </div>
      <table className={asTable ? "w-full text-kit-sup text-kit-page-ink" : "sr-only"}>
        <caption className="sr-only">{`${title}: ${en.chart.table}`}</caption>
        <thead>
          <tr>
            {table.head.map((h) => (
              <th key={h} scope="col" className="py-kit-4 text-left font-kit-semibold text-kit-page-ink-2">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r, i) => (
            <tr key={i} className="shadow-kit-line-top">
              {r.map((c, k) => (
                <td key={k} className={["py-kit-4 tabular-nums", k ? "text-right" : ""].join(" ")}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

const H = 160;

/** Columns: this hour orange, the usual as a mark, hatched where short of it, pale still to come. */
export function ColumnsChart({ title, sentence, points, fmt }: { title: string; sentence: string; points: readonly Point[]; fmt: (v: number) => string }) {
  const [ref, box] = useBox<HTMLDivElement>();
  const W = Math.max(box.width, 200);
  const top = Math.max(1, ...points.map((p) => Math.max(p.value, p.usual ?? 0)));
  const bw = W / points.length;
  const every = bw < 28 ? Math.ceil(28 / bw) : 1;
  return (
    <ChartFrame kind="columns" title={title} sentence={sentence} table={{ head: ["", en.chart.now, en.chart.usual], rows: points.map((p) => [p.label, fmt(p.value), p.usual != null ? fmt(p.usual) : ""]) }}>
      <div ref={ref} className="w-full">
        <svg width={W} height={H + 20} role="presentation">
          <defs>
            <pattern id="kit-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" className="fill-kit-chart-dim" />
              <rect width="2" height="6" className="fill-kit-chart-hatch" />
            </pattern>
          </defs>
          {points.map((p, i) => {
            const h = (p.value / top) * H;
            const u = p.usual != null ? (p.usual / top) * H : null;
            const x = i * bw + bw * 0.15;
            const w = bw * 0.7;
            return (
              <g key={i}>
                {u != null && u > h ? <rect x={x} y={H - u} width={w} height={u - h} fill="url(#kit-hatch)" rx="2" /> : null}
                <rect x={x} y={H - h} width={w} height={Math.max(h, 1)} rx="3" className={p.now ? "fill-kit-now-page" : p.toCome ? "fill-kit-chart-b5" : "fill-kit-chart-b1"} />
                {u != null ? <rect x={x} y={H - u - 1} width={w} height="2" className="fill-kit-page-ink" /> : null}
                {i % every === 0 ? (
                  <text x={x + w / 2} y={H + 15} textAnchor="middle" className="fill-kit-page-ink-2 text-kit-small">
                    {p.label}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>
    </ChartFrame>
  );
}

/** Line: the day so far against the usual day, the now point orange. */
export function LineChart({ title, sentence, points, fmt }: { title: string; sentence: string; points: readonly Point[]; fmt: (v: number) => string }) {
  const [ref, box] = useBox<HTMLDivElement>();
  const W = Math.max(box.width, 200);
  const top = Math.max(1, ...points.map((p) => Math.max(p.value, p.usual ?? 0)));
  const x = (i: number) => 8 + (i / Math.max(1, points.length - 1)) * (W - 16);
  const y = (v: number) => 8 + (1 - v / top) * (H - 16);
  const cur = points.filter((p) => !p.toCome);
  const now = points.findIndex((p) => p.now);
  return (
    <ChartFrame kind="line" title={title} sentence={sentence} table={{ head: ["", en.chart.now, en.chart.usual], rows: points.map((p) => [p.label, p.toCome ? en.chart.stillToCome : fmt(p.value), p.usual != null ? fmt(p.usual) : ""]) }}>
      <div ref={ref} className="w-full">
        <svg width={W} height={H + 20} role="presentation">
          <polyline fill="none" strokeWidth="2" strokeDasharray="4 4" className="stroke-kit-chart-b4" points={points.map((p, i) => `${x(i)},${y(p.usual ?? 0)}`).join(" ")} />
          <polyline fill="none" strokeWidth="2" className="stroke-kit-chart-b1" points={cur.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} />
          {now >= 0 ? <circle cx={x(now)} cy={y(points[now].value)} r="5" className="fill-kit-now-page stroke-kit-card" strokeWidth="2" /> : null}
          {[0, points.length - 1].map((i) => (
            <text key={i} x={x(i)} y={H + 15} textAnchor={i ? "end" : "start"} className="fill-kit-page-ink-2 text-kit-small">
              {points[i]?.label}
            </text>
          ))}
        </svg>
      </div>
    </ChartFrame>
  );
}

/** Split: one bar cut into its parts, each named with its share. */
export function SplitChart({ title, sentence, parts, fmt }: { title: string; sentence: string; parts: readonly { label: string; value: number }[]; fmt: (v: number) => string }) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  const TONES = ["bg-kit-chart-b1", "bg-kit-chart-b2", "bg-kit-chart-b3", "bg-kit-chart-b4", "bg-kit-chart-b5"];
  return (
    <ChartFrame kind="split" title={title} sentence={sentence} table={{ head: ["", en.chart.total, "%"], rows: parts.map((p) => [p.label, fmt(p.value), `${Math.round((p.value / total) * 100)}%`]) }}>
      <div className="flex h-kit-badge w-full gap-kit-2 overflow-hidden rounded-kit-badge">
        {parts.map((p, i) => (
          <span key={p.label} className={TONES[i % TONES.length]} style={{ width: `${(p.value / total) * 100}%` }} />
        ))}
      </div>
      <ul className="mt-kit-8 flex flex-wrap gap-kit-12 text-kit-sup text-kit-page-ink">
        {parts.map((p, i) => (
          <li key={p.label} className="flex items-center gap-kit-6">
            <i aria-hidden="true" className={["h-kit-stage-dot w-kit-stage-dot rounded-kit-full", TONES[i % TONES.length]].join(" ")} />
            {p.label} <b className="tabular-nums">{`${Math.round((p.value / total) * 100)}%`}</b>
          </li>
        ))}
      </ul>
    </ChartFrame>
  );
}

/** Waffle: a hundred squares, so a share can be counted (drawing shell.js waffle). */
export function WaffleChart({ title, sentence, parts }: { title: string; sentence: string; parts: readonly { label: string; value: number }[] }) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  const n = parts.map((p) => Math.floor((p.value / total) * 100));
  const rest = parts.map((p, i) => [(p.value / total) * 100 - n[i], i] as const).sort((a, b) => b[0] - a[0]);
  for (let z = 0; n.reduce((a, b) => a + b, 0) < 100 && rest.length; z++) n[rest[z % rest.length][1]]++;
  const TONES = ["bg-kit-chart-b1", "bg-kit-chart-b3", "bg-kit-now-page", "bg-kit-chart-b5"];
  return (
    <ChartFrame kind="waffle" title={title} sentence={sentence} table={{ head: ["", "%"], rows: parts.map((p, i) => [p.label, `${n[i]}%`]) }}>
      <div className="grid w-full max-w-kit-sheet-mid grid-cols-10 gap-kit-2">
        {parts.flatMap((p, i) => Array.from({ length: n[i] }, (_, k) => <i key={`${i}-${k}`} className={["aspect-square rounded-kit-qty", TONES[i % TONES.length]].join(" ")} />))}
      </div>
    </ChartFrame>
  );
}

/** Heat: hours across, days down; deeper blue is busier. */
export function HeatChart({ title, sentence, rows, cols, values, fmt }: { title: string; sentence: string; rows: readonly string[]; cols: readonly string[]; values: readonly (readonly number[])[]; fmt: (v: number) => string }) {
  const top = Math.max(1, ...values.flat());
  const TONES = ["bg-kit-chart-b5", "bg-kit-chart-b4", "bg-kit-chart-b3", "bg-kit-chart-b2", "bg-kit-chart-b1"];
  return (
    <ChartFrame kind="heat" title={title} sentence={sentence} table={{ head: ["", ...cols], rows: rows.map((r, i) => [r, ...values[i].map(fmt)]) }}>
      <div className="grid gap-kit-2" style={{ gridTemplateColumns: `auto repeat(${cols.length}, minmax(0, 1fr))` }}>
        <span />
        {cols.map((c) => (
          <span key={c} className="text-center text-kit-small text-kit-page-ink-2">
            {c}
          </span>
        ))}
        {rows.map((r, i) => (
          <div key={r} className="contents">
            <span className="pr-kit-8 text-kit-small text-kit-page-ink-2">{r}</span>
            {values[i].map((v, k) => (
              <i key={k} className={["h-kit-badge rounded-kit-qty", TONES[Math.min(4, Math.floor((v / top) * 4.999))]].join(" ")} />
            ))}
          </div>
        ))}
      </div>
    </ChartFrame>
  );
}

/** Bridge: from one whole to the next by what added and what took away (drawing acc.js bridge). */
export function BridgeChart({ title, sentence, steps, fmt }: { title: string; sentence: string; steps: readonly { label: string; value: number; whole?: boolean }[]; fmt: (v: number) => string }) {
  let at = 0;
  const S = steps.map((s) => {
    const a = s.whole ? 0 : at;
    const z = s.whole ? s.value : at + s.value;
    at = z;
    return { ...s, lo: Math.min(a, z), hi: Math.max(a, z) };
  });
  const top = Math.max(...S.map((s) => s.hi));
  const low = Math.min(0, ...S.map((s) => s.lo));
  const span = top - low || 1;
  return (
    <ChartFrame kind="bridge" title={title} sentence={sentence} table={{ head: ["", en.chart.total], rows: steps.map((s) => [s.label, fmt(s.value)]) }}>
      <div className="flex w-full items-stretch gap-kit-8" style={{ height: H }}>
        {S.map((s) => (
          <div key={s.label} className="relative min-w-0 flex-1">
            <i
              className={["absolute inset-x-kit-0 rounded-kit-qty", s.whole ? "bg-kit-chart-b1" : s.value < 0 ? "bg-kit-red" : "bg-kit-green"].join(" ")}
              style={{ bottom: `${((s.lo - low) / span) * 100}%`, height: `max(2px, ${((s.hi - s.lo) / span) * 100}%)` }}
            />
          </div>
        ))}
      </div>
      <div className="flex w-full gap-kit-8">
        {S.map((s) => (
          <span key={s.label} className="min-w-0 flex-1 break-words text-center text-kit-small text-kit-page-ink-2">
            {s.label}
            <b className="block tabular-nums text-kit-page-ink">{s.whole ? fmt(s.value) : `${s.value < 0 ? "−" : "+"}${fmt(Math.abs(s.value))}`}</b>
          </span>
        ))}
      </div>
    </ChartFrame>
  );
}
