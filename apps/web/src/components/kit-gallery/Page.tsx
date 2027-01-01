import { useState } from "react";

import { Button, Field } from "@/components/kit";
import { BridgeChart, ColumnsChart, HeatChart, LineChart, SplitChart, WaffleChart } from "@/components/kit/page/Charts";
import { FitTable, LeadCard, NeedsYou, PageTile, RightsList, TickBox, ToastRegion, useTicks } from "@/components/kit/page/PageParts";
import { amount, short } from "@/lib/format";

import { Frame } from "./Frame";
import { LARGE_SUM, LONG_NAME } from "./house";

/** S0 part 5 in the gallery. Figures are samples. */
const HOURS = ["17", "18", "19", "20", "21", "22", "23", "00"];
const SALES = [420, 880, 1610, 1240, 0, 0, 0, 0].map((v, i) => ({ label: HOURS[i], value: v * 1000, usual: [380, 760, 1390, 1520, 1310, 960, 540, 210][i] * 1000, now: i === 3, toCome: i > 3 }));
/* the owner's night as the drawing draws it: 17 hours, 11:00 to 03:00, now 20:00 */
const DAY = ["11", "12", "13", "14", "15", "16", "17", "18", "19", "20", "21", "22", "23", "00", "01", "02", "03"];
const NOW_AT = 9;
const SO_FAR = [120, 60, 340, 420, 560, 310, 520, 900, 2300, 861];
const USUAL = [220, 420, 650, 510, 430, 390, 490, 880, 1290, 420, 1900, 1960, 1880, 1550, 1020, 480, 180];
const NIGHT = DAY.map((h, i) => ({ label: `${h}:00`, value: (SO_FAR[i] ?? 0) * 1000, usual: USUAL[i] * 1000, now: i === NOW_AT, toCome: i > NOW_AT }));
const NIGHT_SUM = String(SO_FAR.reduce((a, v) => a + v, 0) * 1000);
const ROOM = [4, 6, 9, 14, 18, 22, 31, 48, 74, 110].map((v, i) => ({ label: DAY[i], value: v, usual: [5, 8, 12, 15, 17, 21, 30, 46, 66, 92, 104, 98, 80, 60, 38, 18, 6][i], now: i === NOW_AT }));
const ROOM_AHEAD = [104, 98, 80, 60, 38, 18, 6].map((u, k) => ({ label: DAY[NOW_AT + 1 + k], value: 0, usual: u, toCome: true }));
const SPEND = [31, 28, 30, 27, 29, 33, 29].map((v, i) => ({ label: String(i), value: v, usual: 28, now: i === 6 }));
/* open hours by day, Mon to Sun (the drawing's heat): how many of the 17 hours each day is open */
const OPEN = [13, 13, 13, 15, 16, 17, 12];
const HEAT = [1, 1.1, 1.3, 1.6, 2.6, 2.9, 1.5].map((d, r) => DAY.map((_, h) => (h < OPEN[r] ? Math.round(d * [2, 4, 4, 4, 3, 3, 4, 5, 6, 6, 6, 7, 5, 4, 3, 2, 2][h] * 60) * 1000 : null)));
const ROWS = Array.from({ length: 8 }, (_, i) => ({
  id: `o${i}`,
  label: `Receipt ${10412 + i}`,
  cells: {
    no: String(10412 + i),
    table: i === 2 ? LONG_NAME : `Table ${20 + i}`,
    by: ["Samuel", "Patience", "Aisha", "Joel"][i % 4],
    at: `20:${String(10 + i).padStart(2, "0")}`,
    pay: ["Cash", "MTN MoMo", "Card", "Airtel Money"][i % 4],
    sum: i === 5 ? amount(LARGE_SUM) : amount(String((48 + i * 37) * 1000)),
  },
}));
const COLS = [
  { key: "no", label: "Receipt", width: 96, keep: 1, strong: true },
  { key: "sum", label: "UGX", width: 140, keep: 2, align: "end" as const },
  { key: "table", label: "Table", width: 160, keep: 3 },
  { key: "by", label: "By", width: 100, keep: 4 },
  { key: "pay", label: "Paid by", width: 130, keep: 5 },
  { key: "at", label: "At", width: 70, keep: 6 },
];

function Parts({ width }: { width: number }) {
  const [ticks, setTick] = useTicks(["pos:orders:create", "pos:orders:void:request"]);
  const [t, setT] = useState(true);
  // the row opened last stands out, as a screen would show its record beside the list
  const [row, setRow] = useState("o1");
  const [toasts, setToasts] = useState([{ id: "t1", text: "Payment recorded", undo: true }, { id: "t2", text: "Nothing was saved. The line dropped.", bad: true }]);
  const fmt = (v: number) => short(String(v));
  return (
    <div className="flex h-full flex-col gap-kit-14 overflow-y-auto bg-kit-page p-kit-16">
      <ToastRegion toasts={toasts} onUndo={(id) => setToasts((l) => l.filter((x) => x.id !== id))} onClose={(id) => setToasts((l) => l.filter((x) => x.id !== id))} />
      <LeadCard
        label="Net sales so far, without VAT"
        amount={NIGHT_SUM}
        change={{ text: "+5.6%", up: true, good: true }}
        line="vs a usual Saturday by 20:12"
        hours={NIGHT}
        target={{ value: "18300000", reach: "18800000", line: "Tonight should end near UGX 18.8M, UGX 482K over your target" }}
        facts={[
          { label: "Best hour", value: short("2300000"), line: "19:00 to 20:00" },
          { label: "Tables taken", value: "41 of 60", line: "110 guests" },
          { label: "Not paid yet", value: short("4200000"), line: "on 39 open bills" },
        ]}
        onOpen={() => undefined}
        onTarget={() => undefined}
      />
      <div className="grid grid-cols-kit-tiles gap-kit-14">
        <PageTile label="Guests" value="237" change={{ text: "+6.6%", up: true, good: true }} vs="vs 222" points={[...ROOM, ...ROOM_AHEAD]} cap="110 in the room now" onOpen={() => undefined} />
        <PageTile label="Spend per guest" unit="UGX" value={short("29000")} change={{ text: "+3.1%", up: true, good: true }} vs="vs 28K" points={SPEND} cap="Best in the garden, 34K" onOpen={() => undefined} />
        <PageTile label="Taken off after sending" value="3" change={{ text: "+2", up: true, good: false }} vs="usual 1" points={[0, 0, 1, 1, 1, 2, 3].map((v, i) => ({ label: String(i), value: v, usual: 1, now: i === 6 }))} cap="Two by Joel" onOpen={() => undefined} />
        <PageTile label="Largest sum" unit="UGX" value={short(LARGE_SUM)} change={{ text: "−12.0%", up: false, good: false }} vs="vs last Saturday" />
      </div>
      <NeedsYou
        total={9}
        needs={[
          { id: "n1", title: "Someone was hurt", line: "Patience wrote it. Esther has it", action: "I have seen it" },
          { id: "n2", title: "4 orders are late", line: "Tables 24, 40, 38, 55. 2 wait for food, 2 for the bar. The longest waits 31 min", value: "31 min" },
          { id: "n3", title: "Tonic water is running low", line: "17 bottles at the bar, 24 in the main store", value: "21:10" },
          { id: "n4", title: LONG_NAME, line: "Tab 203 · open 3 h 12 min", amount: "182000" },
          { id: "n5", title: "Till 1 is over its cash limit", line: "Holds UGX 1.2M, limit 1M", amount: "220000" },
          { id: "n6", title: "Write-off to approve", line: "Dembe asked at 18:28", amount: "112000" },
        ]}
        others={2}
        onAct={() => undefined}
        onOpen={() => undefined}
        onAll={() => undefined}
      />
      <FitTable label="Receipts tonight" columns={COLS} rows={ROWS} onOpen={setRow} current={row} />
      <RightsList
        role="Waiter"
        groups={[
          { name: "Orders", rights: [{ key: "pos:orders:create", label: "Take an order" }, { key: "pos:orders:void:request", label: "Ask to void a line", line: "A supervisor answers" }] },
          { name: "Money", rights: [{ key: "pos:payments:take", label: "Take a payment" }, { key: "pos:accounting:read", label: "See the books", locked: "Never for a waiter (rule 5)" }] },
        ]}
        value={ticks}
        onChange={setTick}
      />
      <div className="rounded-kit-card bg-kit-card p-kit-16 shadow-kit-raised">
        <TickBox label="Print the bill when it is asked for" checked={t} onChange={setT} />
        <Field label="Name on the tab" value={LONG_NAME} size={width < 600 ? "touch" : "laptop"} />
        <Field label="Phone" placeholder="+256 700 000 123" required hint="Only for the receipt" size={width < 600 ? "touch" : "laptop"} />
        <Field label="Amount" value="UGX 1,234,567,890" error="More than the bill" size={width < 600 ? "touch" : "laptop"} />
      </div>
      <div className="flex flex-wrap items-start gap-kit-8 rounded-kit-card bg-kit-card p-kit-16 shadow-kit-raised" data-kit-part="buttons">
        {(["touch", "laptop"] as const).flatMap((size) =>
          (["filled", "tonal", "text", "danger"] as const).map((tone) => (
            <Button key={`${size}-${tone}`} tone={tone} size={size}>
              {`${tone} · ${size}`}
            </Button>
          )),
        )}
        {(["touch", "laptop"] as const).flatMap((size) =>
          (["filled", "tonal"] as const).map((tone) => (
            <Button key={`${size}-${tone}-off`} tone={tone} size={size} disabled>
              {`${tone} · ${size} · off`}
            </Button>
          )),
        )}
      </div>
      <ColumnsChart title="Sales by hour" sentence="20:00 is UGX 1.2M so far against a usual 1.5M; 19:00 was the best hour, above usual." points={SALES} fmt={fmt} />
      <LineChart title="The day so far" sentence="Sales run above the usual Saturday until 20:00." points={SALES.map((p, i) => ({ ...p, value: SALES.slice(0, i + 1).reduce((a, q) => a + q.value, 0), usual: SALES.slice(0, i + 1).reduce((a, q) => a + (q.usual ?? 0), 0) }))} fmt={fmt} />
      <SplitChart title="How people paid" sentence="Cash is almost half; mobile money is a third." parts={[{ label: "Cash", value: 2210000 }, { label: "MTN MoMo", value: 1120000 }, { label: "Airtel Money", value: 510000 }, { label: "Card", value: 972000 }]} fmt={fmt} />
      <WaffleChart title="Tables taken" sentence="41 of 60 tables are taken; 7 of them are Samuel's, 19 are free." of="tables" parts={[{ label: "Other waiters", value: 34 }, { label: "Free", value: 19 }, { label: "Samuel's", value: 7 }]} />
      <HeatChart title="When it is busy" sentence="Saturday at 22:00 is the busiest hour of the week; Monday and Tuesday are quiet all day." rows={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]} cols={DAY} values={HEAT} fmt={(v) => short(v)} />
      <BridgeChart title="From sales to cash in the till" sentence="UGX 4.8M sold; voids, discounts and mobile money leave UGX 2.2M of cash." steps={[{ label: "Sold", value: 4812000, whole: true }, { label: "Voids", value: -96000 }, { label: "Discounts", value: -182000 }, { label: "Mobile money", value: -1630000 }, { label: "Card", value: -972000 }, { label: "Cash", value: 1932000, whole: true }]} fmt={fmt} />
    </div>
  );
}

export function PageGallery() {
  return (
    <div className="flex flex-col gap-kit-24" data-kit-part="page-gallery">
      <Frame id="page-parts-390" label="Page parts · phone" width={390} height={2400}>
        <Parts width={390} />
      </Frame>
      <Frame id="page-parts-1366" label="Page parts · laptop" width={1366} height={2200}>
        <Parts width={1366} />
      </Frame>
    </div>
  );
}
