import { useId, useState, type ReactNode } from "react";

import { amount as amountOf, short, type MoneyIn } from "@/lib/format";
import { useBox } from "@/lib/use-box";
import { en } from "@/words/en";

import { Button } from "../Button";
import { KitIcon } from "../KitIcon";
import { FOCUS, TAP } from "../states";

import { ChartTable, slab, wideAt, type Point } from "./Charts";

/**
 * S0 part 5: the page parts (the office ground: white, no grey; drawing dash.js, office.js, desk.css).
 * Each takes plain data and calls back; none asks the API.
 */

/** A change: arrow and sign carry it; the colour only says whether it is good (drawing shell.js chg). */
export type Change = { text: string; up: boolean; good: boolean };

function Tri({ up }: { up: boolean }) {
  return (
    <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true" className="flex-none fill-current">
      <polygon points={up ? "5,1 9.6,9 0.4,9" : "5,9 0.4,1 9.6,1"} />
    </svg>
  );
}

/** The drawing's hatch (charts.js svg defs): 5 wide, a 1.6 line, turned 45 degrees. */
function Hatch({ id, ground, line }: { id: string; ground: string; line: string }) {
  return (
    <defs>
      <pattern id={id} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="5" height="5" className={ground} />
        <rect width="1.6" height="5" className={line} />
      </pattern>
    </defs>
  );
}

function useSvgId(stem: string) {
  return `${stem}-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
}

type Box = { width: number; height: number };

/** The lead card's bars (drawing charts.js bars, dark): usual to the mark, brighter above it, hatched short of it, this hour orange, the rest our guess. */
function LeadBars({ hours, box, fmt, hatch }: { hours: readonly Point[]; box: Box; fmt: (v: number) => string; hatch: string }) {
  const W = box.width, H = box.height, n = hours.length;
  if (!W || !H || !n) return null;
  const slot = W / n;
  const bw = Math.max(2, Math.min(54, slot - (slot > 36 ? 9 : slot > 18 ? 5 : slot > 9 ? 3 : 1.5)));
  const foot = 23, lab = 22, base0 = H - foot;
  const max = Math.max(1, ...hours.map((p) => Math.max(p.toCome ? 0 : p.value, p.usual ?? 0)));
  const y = (v: number) => base0 - ((base0 - lab) * Math.max(0, v)) / max;
  const px = max / (base0 - lab);
  const rt = Math.min(9, bw * 0.3), rb = Math.min(3, bw * 0.15);
  const xs = hours.map((_, i) => slot * (i + 0.5));
  const now = hours.findIndex((p) => p.now);
  let best = -1;
  hours.forEach((p, i) => { if (!p.toCome && !p.now && (best < 0 || p.value > hours[best].value)) best = i; });
  const bars = hours.map((p, i) => {
    const x = xs[i] - bw / 2, isNow = i === now;
    const piece = (a: number, z: number, cls: string, t: number, f: number, fill?: string) => {
      const d = slab(x, y(z), bw, y(a) - y(z), t, f);
      return d ? <path key={`${cls}-${a}`} className={cls} fill={fill} d={d} /> : null;
    };
    const main = isNow ? "fill-kit-lead-now" : "fill-kit-lead-b3";
    const c = p.toCome ? null : p.value, b = p.usual ?? null;
    if (c == null) return b ? [piece(0, b, "fill-kit-lead-future", rt, rb)] : [];
    if (!b) return [piece(0, c, main, rt, rb)];
    const top = Math.max(b, c), low = Math.min(b, c), cut = Math.max(0, Math.min(low, top - 5 * px)), gp = (cut / px > 6 ? 1.5 : 1) * px;
    if (Math.abs(c - b) < b * 0.05 || top / px < 7) return [piece(0, c, main, rt, rb)];
    return c < b
      ? [piece(0, Math.min(c, cut), main, 1.5, rb), piece(Math.min(c, cut) + gp, b, "", rt, 1.5, `url(#${hatch})`)]
      : [piece(0, cut, main, 1.5, rb), piece(cut + gp, c, isNow ? "fill-kit-lead-now-2" : "fill-kit-lead-above", rt, 1.5)];
  });
  // words on the chart: each is kept only where it touches no other (this hour first), inside the chart
  type Word = { x: number; y: number; w: number; text: string; cls: string };
  const kept: Word[] = [];
  const put = (wd: Word) => {
    const x = Math.max(wd.w / 2 + 1, Math.min(W - wd.w / 2 - 1, wd.x));
    if (kept.some((k) => Math.abs(k.x - x) < (k.w + wd.w) / 2 + 6 && Math.abs(k.y - wd.y) < 18)) return;
    kept.push({ ...wd, x });
  };
  const valueAt = (i: number) => {
    const p = hours[i];
    const text = fmt(p.value);
    const w = wideAt(text, 12);
    // the label stands clear of every bar under its width, not only its own (a wide label over a thin
    // bar would sit on a taller neighbour); with no room left above them it is not drawn
    const under = hours.filter((_, j) => Math.abs(xs[j] - xs[i]) < w / 2 + bw / 2);
    const ly = Math.min(...under.map((q) => y(Math.max(q.toCome ? 0 : q.value, q.usual ?? 0)))) - 6;
    if (ly < 12) return;
    put({ x: xs[i], y: ly, w, text, cls: i === now ? "fill-kit-lead-now-word text-kit-bar" : "fill-kit-on-brand text-kit-bar" });
  };
  if (now >= 0) valueAt(now);
  if (best >= 0) valueAt(best);
  const lw = Math.max(...hours.map((p) => wideAt(p.label, 12)));
  const every = [1, 2, 3, 4, 6, 8, 12].find((e) => slot * e >= lw + 8) ?? n;
  if (now >= 0) put({ x: xs[now], y: H - 5, w: wideAt(hours[now].label, 12), text: hours[now].label, cls: "fill-kit-lead-now-word text-kit-bar" });
  hours.forEach((p, i) => { if (i !== now && i % every === 0) put({ x: xs[i], y: H - 5, w: wideAt(p.label, 12), text: p.label, cls: "fill-kit-on-brand-2 text-kit-owner-note" }); });
  return (
    <svg width={W} height={H} role="presentation" className="block">
      <Hatch id={hatch} ground="fill-kit-lead-hatch-bg" line="fill-kit-lead-hatch" />
      {bars.map((b, i) => (
        <g key={i}>{b}</g>
      ))}
      {kept.map((k, i) => (
        <text key={i} x={k.x} y={k.y} textAnchor="middle" className={[k.cls, "tabular-nums"].join(" ")}>
          {k.text}
        </text>
      ))}
    </svg>
  );
}

/** A key of the legend (drawing .keys span). */
function Key({ tone, hatch, children }: { tone?: string; hatch?: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-kit-7">
      {hatch ? (
        <svg width="12" height="12" aria-hidden="true" className="flex-none rounded-kit-owner-key">
          <Hatch id={hatch} ground="fill-kit-lead-hatch-bg" line="fill-kit-lead-hatch" />
          <rect width="12" height="12" rx="4" fill={`url(#${hatch})`} />
        </svg>
      ) : (
        <i aria-hidden="true" className={["h-kit-owner-key w-kit-owner-key flex-none rounded-kit-owner-key", tone].join(" ")} />
      )}
      {children}
    </span>
  );
}

export type LeadTarget = { value: MoneyIn; reach: MoneyIn; line: string };
export type LeadFact = { label: string; value: string; line?: string };

const num = (v: MoneyIn) => Number(v ?? 0);

/**
 * The lead card (drawing dash.js HB.hero, shell.css .hero): the one number of the page, huge, with a
 * small "UGX", its change as a pill (good green or bad red on the dark ground) and what it is measured
 * against; the hours as bars beside the usual; their legend; the road to the target; a few facts.
 * On a box under 600 wide the number steps down to the drawing's narrow size, the chart to 142 high
 * and the legend to its short words. The bars' numbers are a table, shown on the table button.
 */
export function LeadCard({
  label, amount, change, line, hours, fmt = (v) => short(Math.round(v)), target, facts, onOpen, onTarget, aside,
}: {
  label: string; amount: MoneyIn; change?: Change; line: string; hours?: readonly Point[]; fmt?: (v: number) => string;
  target?: LeadTarget; facts?: readonly LeadFact[]; onOpen?: () => void; onTarget?: () => void; aside?: ReactNode;
}) {
  const [ref, box] = useBox<HTMLElement>();
  const [chartRef, chartBox] = useBox<HTMLDivElement>();
  const [asTable, setAsTable] = useState(false);
  const hatch = useSvgId("kit-lead-hatch");
  const keyHatch = useSvgId("kit-lead-key");
  const phone = box.width > 0 && box.width < 600;
  const hasHours = Boolean(hours && hours.length);
  const labelInner = (
    <>
      {label}
      {onOpen ? <KitIcon name="caretRight" size="inButton" /> : null}
    </>
  );
  const so = num(amount), T = target ? num(target.value) : 0, R = target ? num(target.reach) : 0;
  const top = Math.max(T, R, so) * 1.06 || 1;
  const pc = (v: number) => Math.max(0, Math.min(100, (v / top) * 100));
  const tagAt = pc(T);
  const tagShift = tagAt > 84 ? "translateX(-86%)" : tagAt < 16 ? "translateX(-14%)" : "translateX(-50%)";
  const past = hours?.some((p) => p.now);
  const future = hours?.some((p) => p.toCome);
  return (
    <section ref={ref} data-kit-part="lead-card" className={["bg-kit-lead font-kit text-kit-on-brand shadow-kit-owner-lead", phone ? "rounded-kit-card" : "rounded-kit-page-card"].join(" ")}>
      <div className={["flex flex-col", phone ? "p-kit-16" : "p-kit-22"].join(" ")}>
        <div className="flex min-h-kit-target items-center justify-between gap-kit-14">
          {onOpen ? (
            <button type="button" onClick={onOpen} className={["inline-flex min-h-kit-target min-w-kit-0 items-center gap-kit-3 text-left text-kit-sup text-kit-on-brand-2", FOCUS, TAP].join(" ")}>
              {labelInner}
            </button>
          ) : (
            <span className="min-w-kit-0 text-kit-sup text-kit-on-brand-2">{labelInner}</span>
          )}
          {hasHours ? (
            <button
              type="button"
              aria-pressed={asTable}
              aria-label={asTable ? en.owner.showChart : en.owner.showTable}
              title={asTable ? en.owner.showChart : en.owner.showTable}
              onClick={() => setAsTable((v) => !v)}
              className={["flex h-kit-target w-kit-target flex-none items-center justify-center rounded-kit-seg bg-kit-ink-brand-2 text-kit-on-brand-2", FOCUS, TAP].join(" ")}
            >
              <KitIcon name={asTable ? "reportsChart" : "table"} size="inButton" />
            </button>
          ) : null}
        </div>
        <p className="flex flex-wrap items-baseline gap-x-kit-8 text-kit-on-brand">
          <small className={[phone ? "text-kit-label" : "text-kit-owner-big-unit", "text-kit-on-brand-2"].join(" ")}>{en.owner.currency}</small>
          <b className={phone ? "text-kit-big" : "text-kit-owner-big"}>{amountOf(amount)}</b>
        </p>
        <div className="mt-kit-4 flex min-h-kit-badge flex-wrap items-center gap-x-kit-9 gap-y-kit-4 text-kit-owner-line text-kit-on-brand-2">
          {change ? (
            <span className={["inline-flex items-center gap-kit-5 whitespace-nowrap rounded-kit-seg-button px-kit-9 py-kit-3 text-kit-owner-unit tabular-nums", change.good ? "bg-kit-lead-good-bg text-kit-lead-good" : "bg-kit-lead-bad-bg text-kit-lead-bad"].join(" ")}>
              <Tri up={change.up} />
              {change.text}
            </span>
          ) : null}
          <span>{line}</span>
        </div>
        {hasHours && hours ? (
          <>
            <div ref={chartRef} aria-hidden="true" className={["mt-kit-14 w-full", asTable ? "hidden" : "", phone ? "h-kit-owner-lead-chart-sm" : "h-kit-owner-lead-chart"].join(" ")}>
              <LeadBars hours={hours} box={chartBox} fmt={fmt} hatch={hatch} />
            </div>
            <div className={asTable ? "mt-kit-14" : ""}>
              <ChartTable
                dark
                title={label}
                shown={asTable}
                table={{ head: [en.owner.hour, en.chart.now, en.chart.usual], rows: hours.map((p) => [p.label, p.toCome ? en.chart.stillToCome : fmt(p.value), p.usual != null ? fmt(p.usual) : ""]) }}
              />
            </div>
            {asTable ? null : (
              <div className="mt-kit-12 flex flex-wrap gap-x-kit-16 gap-y-kit-4 text-kit-small text-kit-on-brand-2">
                <Key tone="bg-kit-lead-above">{en.owner.aboveUsual}</Key>
                <Key hatch={keyHatch}>{phone ? en.owner.below : en.owner.belowUsual}</Key>
                {past ? <Key tone="bg-kit-lead-now">{phone ? en.owner.now : en.owner.thisHour}</Key> : null}
                {future ? <Key tone="bg-kit-lead-future">{phone ? en.owner.toCome : en.owner.stillToCome}</Key> : null}
              </div>
            )}
          </>
        ) : null}
        {target ? (
          (() => {
            const road = (
              <>
                <span className="relative mb-kit-8 mt-kit-24 block h-kit-owner-track w-full rounded-kit-qty bg-kit-ink-brand-2">
                  <i className="absolute inset-y-kit-0 left-kit-0 rounded-l-kit-qty bg-kit-lead-b3" style={{ width: `${pc(so)}%` }} />
                  {R > so ? (
                    <i className="absolute inset-y-kit-0 rounded-r-kit-qty bg-kit-lead-ahead" style={{ left: `calc(${pc(so)}% + var(--kit-space-2))`, width: `calc(${pc(R - so)}% - var(--kit-space-2))` }} />
                  ) : null}
                  <span className="absolute bottom-full flex flex-col items-center whitespace-nowrap text-kit-bar text-kit-on-brand" style={{ left: `${tagAt}%`, transform: tagShift }}>
                    {en.chart.target(short(target.value))}
                    <svg width="9" height="7" aria-hidden="true" className="fill-current">
                      <polygon points="0,0 9,0 4.5,7" />
                    </svg>
                  </span>
                </span>
                <span className="flex items-start justify-between gap-kit-10 text-kit-small text-kit-on-brand-2">
                  <span className="min-w-kit-0 text-left">{target.line}</span>
                  {onTarget ? <KitIcon name="caretRight" size="inButton" /> : null}
                </span>
              </>
            );
            const cls = "mt-kit-12 block w-full pt-kit-10 shadow-kit-owner-lead-line";
            return onTarget ? (
              <button type="button" onClick={onTarget} className={[cls, "text-left", FOCUS, TAP].join(" ")}>
                {road}
              </button>
            ) : (
              <div className={cls}>{road}</div>
            );
          })()
        ) : null}
        {facts && facts.length ? (
          <dl className={["mt-kit-16 grid gap-x-kit-20 gap-y-kit-12 pt-kit-14 shadow-kit-owner-lead-line", phone ? "grid-cols-kit-two" : "grid-cols-kit-pad"].join(" ")}>
            {facts.map((f) => (
              <div key={f.label} className="min-w-kit-0 break-words">
                <dt className="text-kit-small text-kit-on-brand-2">{f.label}</dt>
                <dd className="text-kit-owner-fact tabular-nums text-kit-on-brand">{f.value}</dd>
                {f.line ? <dd className="text-kit-small text-kit-on-brand-2">{f.line}</dd> : null}
              </div>
            ))}
          </dl>
        ) : null}
        {aside}
      </div>
    </section>
  );
}

/** A tile's small chart (drawing charts.js area, mini): the day as a line on its tide, the usual hatched behind, the now dot orange. */
function TileLine({ points, box, hatch }: { points: readonly Point[]; box: Box; hatch: string }) {
  const W = box.width, H = box.height, n = points.length;
  if (!W || !H || n < 2) return null;
  const foot = 3, top = 5;
  const max = Math.max(1, ...points.map((p) => Math.max(p.toCome ? 0 : p.value, p.usual ?? 0)));
  const X = (i: number) => 3 + ((W - 7) * i) / (n - 1);
  const Y = (v: number) => H - foot - ((H - foot - top) * v) / max;
  const pt = (i: number, v: number) => `${Math.round(X(i) * 10) / 10},${Math.round(Y(v) * 10) / 10}`;
  const ground = H - foot;
  const seen = points.map((p, i) => [p, i] as const).filter(([p]) => !p.toCome);
  const last = seen.length ? seen[seen.length - 1][1] : -1;
  const dot = points.findIndex((p) => p.now);
  const at = dot >= 0 ? dot : last;
  const hasBase = points.some((p) => p.usual != null);
  return (
    <svg width={W} height={H} role="presentation" className="block">
      <Hatch id={hatch} ground="fill-kit-page" line="fill-kit-chart-hatch" />
      {hasBase ? <polygon fill={`url(#${hatch})`} points={[...points.map((p, i) => pt(i, p.usual ?? 0)), `${X(n - 1)},${ground}`, `3,${ground}`].join(" ")} /> : null}
      {seen.length > 1 ? (
        <>
          <polygon className="fill-kit-chart-area" points={[...seen.map(([p, i]) => pt(i, p.value)), `${X(last)},${ground}`, `${X(seen[0][1])},${ground}`].join(" ")} />
          <polyline fill="none" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" className="stroke-kit-chart-b4" points={seen.map(([p, i]) => pt(i, p.value)).join(" ")} />
        </>
      ) : null}
      {at >= 0 ? <circle cx={X(at)} cy={Y(points[at].value)} r="4.5" strokeWidth="2.5" className="fill-kit-now-page stroke-kit-card" /> : null}
    </svg>
  );
}

/**
 * A tile (drawing shell.js tile, shell.css .tile): its label with a chevron when it opens, the figure,
 * the change (green or red, with its arrow) and what it is against, a small line chart with the now
 * dot, and a caption. On a box under 240 wide it takes the drawing's phone padding and figure.
 */
export function PageTile({
  label, value, unit, change, vs, points, cap, onOpen,
}: {
  label: string; value: string; unit?: string; change?: Change; vs?: string; points?: readonly Point[]; cap?: ReactNode; onOpen?: () => void;
}) {
  const [ref, box] = useBox<HTMLDivElement>();
  const [chartRef, chartBox] = useBox<HTMLSpanElement>();
  const hatch = useSvgId("kit-tile-hatch");
  const phone = box.width > 0 && box.width < 240;
  const inner = (
    <>
      <span className="flex min-w-kit-0 items-center gap-kit-3 text-kit-sup text-kit-page-ink-2">
        <span className="min-w-kit-0 break-words">{label}</span>
        {onOpen ? (
          <span className="flex-none text-kit-page-chevron">
            <KitIcon name="caretRight" size="inButton" />
          </span>
        ) : null}
      </span>
      <span className={["tabular-nums text-kit-page-ink", phone ? "text-kit-owner-fig-sm" : "text-kit-owner-fig"].join(" ")}>
        {unit ? <small className="mr-kit-5 text-kit-owner-unit text-kit-page-ink-2">{unit}</small> : null}
        {value}
      </span>
      {change || vs ? (
        <span className="mb-kit-8 flex flex-wrap items-center gap-x-kit-9 gap-y-kit-2 text-kit-owner-tile-line text-kit-page-ink-2">
          {change ? (
            <span className={["inline-flex items-center gap-kit-5 whitespace-nowrap text-kit-owner-tile-change tabular-nums", change.good ? "text-kit-green" : "text-kit-red"].join(" ")}>
              <Tri up={change.up} />
              {change.text}
            </span>
          ) : null}
          {vs ? <span>{vs}</span> : null}
        </span>
      ) : null}
      {points && points.length > 1 ? (
        <span className="mt-auto block w-full pt-kit-12" aria-hidden="true">
          <span ref={chartRef} className={["block w-full", phone ? "h-kit-owner-tile-chart-sm" : "h-kit-owner-tile-chart"].join(" ")}>
            <TileLine points={points} box={chartBox} hatch={hatch} />
          </span>
        </span>
      ) : null}
      {cap ? <span className="mt-kit-8 text-kit-owner-note text-kit-page-ink-2">{cap}</span> : null}
    </>
  );
  const cls = [
    "flex h-full min-h-kit-tile w-full min-w-kit-0 flex-col items-start gap-kit-2 text-left font-kit",
    phone ? "px-kit-14 pb-kit-12 pt-kit-14" : "p-kit-22",
  ].join(" ");
  return (
    <div ref={ref} data-kit-part="page-tile" className={["flex min-w-kit-0 bg-kit-card shadow-kit-owner-card", phone ? "rounded-kit-card" : "rounded-kit-page-card"].join(" ")}>
      {onOpen ? (
        <button type="button" onClick={onOpen} className={[cls, phone ? "rounded-kit-card" : "rounded-kit-page-card", FOCUS, TAP].join(" ")}>
          {inner}
        </button>
      ) : (
        <div className={cls}>{inner}</div>
      )}
    </div>
  );
}

/** One thing that needs the owner: a title, what it means, a figure (money or words) and the one thing to do. */
export type Need = { id: string; title: string; line: string; amount?: MoneyIn; value?: string; action?: string };

/**
 * Needs you (drawing dash.js HB.needs, shell.css .first and .row): the head with a blue "All n" link;
 * the first thing as a callout with its action and "See why"; each other as a row with its figure on
 * the right and a chevron; what waits for an answer counted under them.
 */
export function NeedsYou({ needs, total, others = 0, onAct, onOpen, onAll }: { needs: readonly Need[]; total?: number; others?: number; onAct?: (id: string) => void; onOpen?: (id: string) => void; onAll?: () => void }) {
  const [ref, box] = useBox<HTMLElement>();
  const phone = box.width > 0 && box.width < 600;
  const [first, ...rest] = needs;
  const lead = first && first.action ? first : null;
  const rows = lead ? rest : needs;
  const figure = (n: Need) => (n.amount != null ? `${en.owner.currency} ${short(n.amount)}` : n.value ?? "");
  return (
    <section ref={ref} data-kit-part="needs-you" aria-label={en.page.needsYou} className={["bg-kit-card font-kit shadow-kit-owner-card", phone ? "rounded-kit-card" : "rounded-kit-page-card"].join(" ")}>
      <div className={phone ? "p-kit-16" : "p-kit-22"}>
        <header className="flex min-h-kit-target items-center justify-between gap-kit-14">
          <h2 className="min-w-kit-0 text-kit-owner-h text-kit-page-ink">{en.page.needsYou}</h2>
          {onAll ? (
            <button type="button" onClick={onAll} className={["inline-flex min-h-kit-target flex-none items-center gap-kit-5 whitespace-nowrap text-kit-label text-kit-page-link", FOCUS, TAP].join(" ")}>
              {en.page.all(total ?? needs.length)}
              <KitIcon name="caretRight" size="inButton" />
            </button>
          ) : null}
        </header>
        {lead ? (
          <div className="mb-kit-4 mt-kit-8 rounded-kit-card-lg bg-kit-page-field px-kit-16 py-kit-14">
            <div className="flex flex-wrap items-baseline justify-between gap-x-kit-12 gap-y-kit-2">
              <span className="min-w-kit-0 break-words text-kit-owner-h text-kit-page-ink">{lead.title}</span>
              {lead.amount != null ? (
                <span className="whitespace-nowrap text-kit-owner-fig-md tabular-nums text-kit-page-ink">
                  <small className="mr-kit-4 text-kit-bar text-kit-page-ink-2">{en.owner.currency}</small>
                  {short(lead.amount)}
                </span>
              ) : lead.value ? (
                <span className="whitespace-nowrap text-kit-owner-fig-md tabular-nums text-kit-page-ink">{lead.value}</span>
              ) : null}
            </div>
            <p className="mb-kit-12 mt-kit-2 text-kit-sup text-kit-page-ink-2">{lead.line}</p>
            <div className="flex flex-wrap gap-kit-8">
              <Button tone="filled" size="laptop" onClick={() => onAct?.(lead.id)}>
                {lead.action}
              </Button>
              <Button tone="tonal" size="laptop" onClick={() => onOpen?.(lead.id)}>
                {en.owner.seeWhy}
              </Button>
            </div>
          </div>
        ) : null}
        <div>
          {rows.map((n, i) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onOpen?.(n.id)}
              className={["grid min-h-kit-row-s w-full items-center gap-x-kit-10 gap-y-kit-1 py-kit-10 text-left", i ? "shadow-kit-line-top" : "", FOCUS, TAP].join(" ")}
              style={{ gridTemplateColumns: "minmax(0, 1fr) auto var(--kit-size-icon-sm)" }}
            >
              <span className="min-w-kit-0 break-words text-kit-owner-row text-kit-page-ink">{n.title}</span>
              <span className="whitespace-nowrap text-right text-kit-owner-row tabular-nums text-kit-page-ink">{figure(n)}</span>
              <span className="col-start-3 row-span-2 row-start-1 text-kit-page-chevron">
                <KitIcon name="caretRight" size="inButton" />
              </span>
              <span className="col-span-2 min-w-kit-0 break-words text-kit-owner-row-sub text-kit-page-ink-2">{n.line}</span>
            </button>
          ))}
        </div>
        {others ? (
          <button type="button" onClick={onAll} className={["mt-kit-4 inline-flex min-h-kit-target items-center gap-kit-5 text-kit-label text-kit-page-link", FOCUS, TAP].join(" ")}>
            {en.page.waitForOthers(others)}
            <KitIcon name="caretRight" size="inButton" />
          </button>
        ) : null}
      </div>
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
        <div key={t.id} role={t.bad ? "alert" : "status"} className={["pointer-events-auto flex min-h-kit-target max-w-full items-center gap-kit-12 rounded-kit-control px-kit-16 text-kit-body shadow-kit-up", t.bad ? "bg-kit-red text-kit-stage-ink" : "bg-kit-page-ink text-kit-stage-ink"].join(" ")}>
          <span className="min-w-0 break-words py-kit-8">{t.text}</span>
          {t.undo ? (
            <button type="button" onClick={() => onUndo?.(t.id)} className={["min-h-kit-target flex-none px-kit-8 font-kit-bold text-kit-stage-ink-3", FOCUS].join(" ")}>
              {en.page.undo}
            </button>
          ) : null}
          {t.bad ? (
            <button type="button" aria-label={en.frame.close} onClick={() => onClose?.(t.id)} className={["flex min-h-kit-target min-w-kit-target flex-none items-center justify-center", FOCUS].join(" ")}>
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
