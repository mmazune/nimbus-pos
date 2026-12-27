# Dashboard craft: sources

Checked 26 Dec 2026. Re-check each licence at project start. The five `ui-sources` rules hold: read with `npx shadcn@latest view`, port into the project's folder, add a ledger row. **Wrapper rule:** a part whose defaults break a house ban is used only through the one `Chart` wrapper, which overrides them (D75).

**First choice since the evening of 26 Dec:** the kit's own `charts.js` (about 30 KB, no licence, already checked at 15 widths) for bars with tips, two-part bars, hills, the wall, areas, ranges, dots and corners. In a React product port its shapes over visx scales, inside the one `Chart` wrapper. The table is for what the kit does not have.

| Need | First choice | Licence | Take, and leave |
|---|---|---|---|
| Line, area, bar, waterfall, sparkline, scatter, sankey, treemap | Bklit UI, through the wrapper | MIT | Take marks, crosshair, tooltip, `status="loading"`, accessible name, table toggle. Leave gradient fills, the 1,100 ms enter, springs, its palette |
| A part Bklit lacks | shadcn chart on Recharts v3 | MIT | Take `ChartContainer` and `accessibilityLayer`. Leave stock colours and default animation |
| Bullet, calendar, any chart we build | visx scales and shapes | MIT | Leave its demo styles |
| Heat map | Our own CSS grid of cells | Ours | Second choice Bklit `heatmap` |
| Live line, or over 1,500 marks | uPlot, canvas, about 48 KB | MIT | Leave its default look |
| Table | TanStack Table with kit cells; TanStack Virtual past 100 rows | MIT | It has no look to leave |
| URL state · date range · command palette | nuqs · preset list with react-day-picker · cmdk | MIT | Leave default styles |
| Numbers, money, dates | `Intl`, built in | Platform | Leave hand-built strings |
| Layout | CSS Grid, designed layouts | Platform | react-grid-layout only by ADR |
| A true market-price chart | TradingView Lightweight Charts | Apache 2.0 | Its licence needs a visible credit and link |

**Banned or not used:** Bklit's gauge, pie, radar, ring, globe, particle and shader parts · Chart.js · ECharts by default (about 1,000 KB) · Tremor (Apache 2.0 in its repository; ideas only, never installed) · Polaris Viz (deprecated) · Plausible's code (AGPL) · Tabler · evilcharts · Nivo unless its spring motion is replaced · paid packs without the owner's word · the shadcn `dashboard-01` block and any pasted ready-made dashboard · any design skill that runs hooks or downloads a program.

**Update `ui-sources` (it is out of date here):** (1) Bklit now lists 25 charts, among them heat map, waterfall, treemap, scatter, funnel and sparkline, not seven. (2) Move "ring" and "candlestick" from Take to Leave; candlestick only on a market-price screen. (3) Add to Leave: the 1,100 ms enter, spring crosshairs, the spring gauge, particle, shader and globe parts; note that reduced motion is only partly handled. (4) Add the wrapper rule. (5) "No paid tier" needs a note: Bklit Studio is described as proprietary; the charts stay MIT. (6) Add rows for uPlot, visx, TanStack Table and Virtual, nuqs, cmdk and react-day-picker, and list Chart.js, Tremor, Polaris Viz and Tabler under "Not adopted". (7) Set the checked date to 26 Dec 2026.

