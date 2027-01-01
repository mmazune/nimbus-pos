import { useState } from "react";

import { Button, Field } from "@/components/kit";
import { BridgeChart, ColumnsChart, HeatChart, LineChart, SplitChart, WaffleChart } from "@/components/kit/page/Charts";
import { FitTable, LeadCard, NeedsYou, PageTile, RightsList, TickBox, ToastRegion, useTicks } from "@/components/kit/page/PageParts";
import { amount, money, short } from "@/lib/format";

import { Frame } from "./Frame";
import { LARGE_SUM, LONG_NAME } from "./house";

/** S0 part 5 in the gallery. Figures are samples. */
const HOURS = ["17", "18", "19", "20", "21", "22", "23", "00"];
const SALES = [420, 880, 1610, 1240, 0, 0, 0, 0].map((v, i) => ({ label: HOURS[i], value: v * 1000, usual: [380, 760, 1390, 1520, 1310, 960, 540, 210][i] * 1000, now: i === 3, toCome: i > 3 }));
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
  const [toasts, setToasts] = useState([{ id: "t1", text: "Payment recorded", undo: true }, { id: "t2", text: "Nothing was saved. The line dropped.", bad: true }]);
  const fmt = (v: number) => short(String(v));
  return (
    <div className="flex h-full flex-col gap-kit-14 overflow-y-auto bg-kit-page p-kit-16">
      <ToastRegion toasts={toasts} onUndo={(id) => setToasts((l) => l.filter((x) => x.id !== id))} onClose={(id) => setToasts((l) => l.filter((x) => x.id !== id))} />
      <LeadCard label="Sales tonight" value={money("4812000")} line="UGX 312,000 above a usual Saturday at this hour." clock="as at 20:12" />
      <div className="grid gap-kit-14" style={{ gridTemplateColumns: width < 600 ? "repeat(2, minmax(0, 1fr))" : "repeat(4, minmax(0, 1fr))" }}>
        <PageTile label="Open tables" value="41" clock="as at 20:12" onOpen={() => undefined} />
        <PageTile label="Average bill" value={short("117000")} clock="as at 20:12" />
        <PageTile label="Voids" value="3" clock="as at 20:12" onOpen={() => undefined} />
        <PageTile label="Largest sum" value={short(LARGE_SUM)} clock="as at 20:12" />
      </div>
      <NeedsYou
        needs={[
          { id: "n1", title: "Ruth asks 10% off table 24", line: "Samuel's table · UGX 182,000", tone: "amber", word: "Waiting", action: "Answer" },
          { id: "n2", title: LONG_NAME, line: "Tab 203 · open 3 h 12 min", tone: "red", word: "Late", action: "Open" },
        ]}
        others={4}
      />
      <FitTable label="Receipts tonight" columns={COLS} rows={ROWS} onOpen={() => undefined} current="o1" />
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
      <WaffleChart title="Tables taken" sentence="41 of 60 tables are taken; 7 of them are Samuel's." parts={[{ label: "Others", value: 34 }, { label: "Samuel", value: 7 }, { label: "Free", value: 19 }]} />
      <HeatChart title="Busy hours this week" sentence="Friday and Saturday from 19:00 are the busiest; Monday is quiet all day." rows={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]} cols={HOURS} values={[1, 2, 2, 3, 5, 6, 4].map((d) => HOURS.map((_, h) => d * [1, 2, 4, 5, 4, 3, 2, 1][h] * 10))} fmt={(v) => String(v)} />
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
