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
      <ChartTable title={title} table={table} shown={asTable} />
    </figure>
  );
}

export type ChartTableData = Frame["table"];

/** The numbers of a chart as a table: read aloud always, shown when asked (the drawing's "View as table"). */
export function ChartTable({ title, table, shown, dark = false }: { title: string; table: ChartTableData; shown: boolean; dark?: boolean }) {
  // Nothing scrolls sideways (check:ui). A table of more than six columns (the heat: 17 hours) is shown as
  // one block per row, its cells as "head: value" that wrap; the real table stays for the screen reader.
  if (shown && table.head.length > 6) {
    return (
      <div className={["flex flex-col text-kit-sup", dark ? "text-kit-on-brand" : "text-kit-page-ink"].join(" ")}>
        {table.rows.map((r, i) => (
          <div key={i} className={["py-kit-6", dark ? "shadow-kit-owner-lead-line" : "shadow-kit-line-top"].join(" ")}>
            <b className="font-kit-semibold">{r[0]}</b>
            <p className="flex flex-wrap gap-x-kit-12">
              {r.slice(1).map((c, k) => (
                <span key={k} className="whitespace-nowrap tabular-nums">
                  <span className={dark ? "text-kit-on-brand-2" : "text-kit-page-ink-2"}>{table.head[k + 1]}</span> {c}
                </span>
              ))}
            </p>
          </div>
        ))}
      </div>
    );
  }
  return (
    // the hidden table sits in an sr-only box: a table never shrinks below its content, so sr-only on the
    // table itself would still push the page sideways.
    <div className={shown ? "max-w-full" : "sr-only"}>
    <table className={["w-full text-kit-sup", dark ? "text-kit-on-brand" : "text-kit-page-ink"].join(" ")}>
      <caption className="sr-only">{`${title}: ${en.chart.table}`}</caption>
      <thead>
        <tr>
          {table.head.map((h, i) => (
            <th key={i} scope="col" className={["py-kit-4 text-left font-kit-semibold", dark ? "text-kit-on-brand-2" : "text-kit-page-ink-2"].join(" ")}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((r, i) => (
          <tr key={i} className={dark ? "shadow-kit-owner-lead-line" : "shadow-kit-line-top"}>
            {r.map((c, k) => (
              <td key={k} className={["py-kit-4 tabular-nums", k ? "text-right" : ""].join(" ")}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

/**
 * A bar with its own corners (drawing charts.js slab): round at the top, nearly square at the foot.
 * Lower-case path commands only, so the path reads as numbers.
 */
export function slab(x: number, y: number, w: number, h: number, top: number, foot: number): string {
  if (h < 0.5 || w < 0.5) return "";
  const t = Math.max(0, Math.min(top, w / 2, h / 2));
  const f = Math.max(0, Math.min(foot, w / 2, h - t));
  const r = (v: number) => Math.round(v * 10) / 10;
  return [
    `m${r(x)},${r(y + t)}`,
    `a${r(t)},${r(t)} 0 0 1 ${r(t)},${r(-t)}`,
    `h${r(w - 2 * t)}`,
    `a${r(t)},${r(t)} 0 0 1 ${r(t)},${r(t)}`,
    `v${r(h - t - f)}`,
    `a${r(f)},${r(f)} 0 0 1 ${r(-f)},${r(f)}`,
    `h${r(-(w - 2 * f))}`,
    `a${r(f)},${r(f)} 0 0 1 ${r(-f)},${r(-f)}`,
    "z",
  ].join("");
}

/**
 * About how wide a line of letters is, at the largest size of letters (1.25): the parts decide what
 * fits from this, so a word is dropped whole rather than cut at any of the three sizes.
 */
export function wideAt(text: string, size: number): number {
  return text.length * size * 1.25 * 0.62;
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

/** The mosaic's four blocks (drawing .m1 to .m4): the first deep blue with white words, the rest paler with navy. */
const MOSAIC = [
  "bg-kit-chart-b4 text-kit-on-brand",
  "bg-kit-chart-mid text-kit-ink-brand",
  "bg-kit-chart-b2 text-kit-ink-brand",
  "bg-kit-chart-b1 text-kit-ink-brand",
];

/**
 * Mosaic: each part a block as big as its share, named on the block with its count and its share
 * (drawing dash.js mosaic, shell.css .mosaic). 600 wide and more the blocks stand side by side, 330
 * high; narrower they lie one above the other, 420 high. A block too small to carry its name says
 * nothing and is named in the line under the mosaic, as the drawing does. The counts are the parts
 * themselves, so they always add up to the whole.
 */
export function WaffleChart({ title, sentence, parts, of }: { title: string; sentence: string; parts: readonly { label: string; value: number }[]; of?: string }) {
  const [ref, box] = useBox<HTMLDivElement>();
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  const wide = box.width >= 600;
  let at = 0;
  const blocks = parts.map((p, i) => {
    const share = p.value / total;
    const b = { ...p, i, at, share, pct: Math.round(share * 100) };
    at += share;
    return b;
  });
  const fit = blocks.map((b) => {
    const w = (wide ? box.width * b.share : box.width) - 4 - 24;
    const h = (wide ? box.height : box.height * b.share) - 4;
    const v = String(b.value);
    const full = h >= 22 + (18 + 23) * 1.25 && w >= Math.max(wideAt(b.label, 14), wideAt(v, 18));
    const share = full && h >= 22 + (18 + 23 + 18) * 1.25 && w >= wideAt(en.owner.shareOf(b.pct, of), 13);
    const line = !full && h >= 17 * 1.25 + 4 && w >= wideAt(b.label, 13) + wideAt(v, 13) + 8;
    return full ? (share ? "share" : "full") : line ? "line" : "bare";
  });
  const bare = blocks.filter((_, i) => fit[i] === "bare");
  return (
    <ChartFrame kind="waffle" title={title} sentence={sentence} table={{ head: ["", en.owner.count, en.owner.share], rows: blocks.map((b) => [b.label, String(b.value), en.owner.shareOf(b.pct)]) }}>
      <div ref={ref} className={["relative w-full", wide ? "h-kit-owner-mosaic" : "h-kit-owner-mosaic-tall"].join(" ")}>
        {box.width > 0
          ? blocks.map((b, i) => (
              <div
                key={b.label}
                className="absolute p-kit-2"
                style={wide ? { left: `${b.at * 100}%`, width: `${b.share * 100}%`, top: 0, bottom: 0 } : { top: `${b.at * 100}%`, height: `${b.share * 100}%`, left: 0, right: 0 }}
              >
                <div
                  className={[
                    "flex h-full w-full min-w-kit-0 flex-col rounded-kit-badge",
                    fit[i] === "line" ? "justify-center px-kit-10" : "items-start px-kit-12 py-kit-11",
                    MOSAIC[i % MOSAIC.length],
                  ].join(" ")}
                >
                  {fit[i] === "line" ? (
                    <span className="flex w-full items-center justify-between gap-kit-8 text-kit-owner-block-sm">
                      <span>{b.label}</span>
                      <b className="font-kit-bold tabular-nums">{b.value}</b>
                    </span>
                  ) : fit[i] !== "bare" ? (
                    <>
                      <span className="text-kit-owner-block">{b.label}</span>
                      <b className="text-kit-owner-block-fig tabular-nums">{b.value}</b>
                      {fit[i] === "share" ? <span className="text-kit-small">{en.owner.shareOf(b.pct, of)}</span> : null}
                    </>
                  ) : null}
                </div>
              </div>
            ))
          : null}
      </div>
      {bare.length ? <p className="text-kit-small text-kit-page-ink-2">{en.owner.tooThin(bare.map((b) => `${b.label} ${b.value}`).join(", "))}</p> : null}
    </ChartFrame>
  );
}

/** The five tints of the heat, quiet to busy (drawing .k1 to .k5). */
const HEAT = ["bg-kit-chart-pale", "bg-kit-chart-b2", "bg-kit-chart-mid", "bg-kit-chart-b4", "bg-kit-chart-b5"];

/**
 * Heat: hours across, days down, a square cell for each hour in five tints, the busiest outlined
 * (drawing dash.js heat, shell.css .heat). A closed hour is an empty place. Under 560 wide it turns
 * (hours down, days across), as the drawing does; under 760 every second hour is named.
 */
export function HeatChart({ title, sentence, rows, cols, values, fmt }: { title: string; sentence: string; rows: readonly string[]; cols: readonly string[]; values: readonly (readonly (number | null)[])[]; fmt: (v: number) => string }) {
  const [ref, box] = useBox<HTMLDivElement>();
  const top = Math.max(1, ...values.flat().filter((v): v is number => v != null));
  let peak: [number, number] = [-1, -1];
  values.forEach((r, d) => r.forEach((v, h) => { if (v != null && (peak[0] < 0 || v > (values[peak[0]][peak[1]] ?? 0))) peak = [d, h]; }));
  const tint = (v: number) => HEAT[[0.2, 0.4, 0.6, 0.8].filter((b) => v / top >= b).length];
  const tall = box.width > 0 && box.width < 560;
  const every = box.width < 760 ? 2 : 1;
  const high = tall ? "h-kit-owner-heat-tall rounded-kit-owner-heat-tall" : box.width >= 760 ? "h-kit-owner-heat-lg rounded-kit-owner-heat" : "h-kit-owner-heat rounded-kit-owner-heat";
  const cell = (d: number, h: number) => {
    const v = values[d]?.[h];
    return <i key={`${d}-${h}`} className={["block min-w-kit-0", high, v == null ? "" : tint(v), d === peak[0] && h === peak[1] ? "shadow-kit-owner-peak" : ""].join(" ")} />;
  };
  const label = "self-center text-kit-owner-note text-kit-page-ink-2 tabular-nums";
  return (
    <ChartFrame
      kind="heat"
      title={title}
      sentence={sentence}
      table={{ head: ["", ...cols], rows: rows.map((r, d) => [r, ...cols.map((_, h) => (values[d]?.[h] == null ? en.owner.closed : fmt(values[d][h] as number)))]) }}
    >
      <div ref={ref} className="w-full">
        {box.width === 0 ? null : tall ? (
          <div className="grid gap-kit-3" style={{ gridTemplateColumns: `var(--kit-size-owner-heat-label-tall) repeat(${rows.length}, minmax(0, 1fr))` }}>
            <span />
            {rows.map((r) => (
              <span key={r} className={[label, "text-center"].join(" ")}>
                {r}
              </span>
            ))}
            {cols.map((c, h) => (
              <div key={c} className="contents">
                <span className={label}>{c}</span>
                {rows.map((_, d) => cell(d, h))}
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-kit-4" style={{ gridTemplateColumns: `var(--kit-size-owner-heat-label) repeat(${cols.length}, minmax(0, var(--kit-size-owner-heat-col)))` }}>
            {rows.map((r, d) => (
              <div key={r} className="contents">
                <span className={label}>{r}</span>
                {cols.map((_, h) => cell(d, h))}
              </div>
            ))}
            <span />
            {cols.map((c, h) => (
              <span key={c} className={[label, "text-center"].join(" ")}>
                {h % every ? "" : c}
              </span>
            ))}
          </div>
        )}
        <p className="mt-kit-12 flex flex-wrap items-center gap-kit-4 text-kit-small text-kit-page-ink-2">
          {en.owner.quiet}
          {HEAT.map((t) => (
            <i key={t} className={["inline-block h-kit-owner-key w-kit-owner-key rounded-kit-owner-key", t].join(" ")} />
          ))}
          {en.owner.busy}
        </p>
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
