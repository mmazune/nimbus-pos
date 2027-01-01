/**
 * S0: the real case, made up (the drawing's fictional cast and house, design/venue/data.js).
 * Saturday 26 December at 20:12 and at 23:48, seen by Samuel, a waiter in the Restaurant.
 * Figures are samples. Nothing here is read from a venue.
 */
import type { FloorCount, FloorJump, FloorSection } from "@/components/kit/stage/StageFloor";
import type { BoardTicket } from "@/components/kit/stage/StageBoard";
import type { StageTableProps } from "@/components/kit/stage/StageTable";
import { lane } from "@/lib/late";
import { minutesShort, short } from "@/lib/format";
import { en } from "@/words/en";

const AREAS = [
  { id: "bar", n: "Bar", from: 1, to: 22 },
  { id: "rest", n: "Restaurant", from: 23, to: 42 },
  { id: "garden", n: "Garden", from: 43, to: 60 },
] as const;
const OTHERS = ["Patience", "Aisha", "Joel", "Grace"] as const;
export const LONG_NAME = "The Kampala Rugby Supporters' Saturday long table";
export const LARGE_SUM = "1234567890";

/** A fixed sequence, so the two houses are the same on every load. */
function seq(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

export type House = {
  label: string;
  clock: string;
  counts: FloorCount[];
  jumps: FloorJump[];
  sections: FloorSection[];
  tickets: BoardTicket[];
  tabs: number;
  taken: number;
};

type T = StageTableProps & { id: string; area: string };

export function house(at: "20:12" | "23:48"): House {
  const late = at === "23:48";
  const r = seq(late ? 2348 : 2012);
  const mine = new Set(late ? [23, 24, 25, 26, 27, 28, 29, 30, 31] : [23, 24, 25, 26, 28, 31, 33]);
  const free = new Set<number>();
  if (late) [12, 40, 52, 58].forEach((n) => free.add(n));
  else {
    const pool = Array.from({ length: 60 }, (_, i) => i + 1).filter((n) => !mine.has(n));
    while (free.size < 21) free.add(pool[Math.floor(r() * pool.length)]);
  }
  const tables: T[] = [];
  for (let n = 1; n <= 60; n++) {
    const area = AREAS.find((a) => n >= a.from && n <= a.to)!.id;
    const name = String(n);
    if (free.has(n)) {
      tables.push({ id: `t${n}`, area, name, whose: "free", meta: en.table.free, line: en.table.seats(2 + (n % 5) * 2) });
      continue;
    }
    const sum = short(String(Math.round(40 + r() * 900) * 1000));
    if (mine.has(n)) {
      const t: T = { id: `t${n}`, area, name, whose: "mine", meta: sum, line: en.table.guests(1 + (n % 6)) };
      if (n === 24) t.band = { kind: "late", word: en.table.band.late, minutes: minutesShort(late ? 38 : 31) };
      else if (n === 26) t.band = { kind: "ready", word: en.table.band.ready, minutes: minutesShort(4) };
      else if (n === 28) t.band = { kind: "bill", word: en.table.band.bill, minutes: minutesShort(6) };
      else if (n === 31) t.band = { kind: "send", word: en.table.band.send, minutes: minutesShort(3) };
      if (n === 33 || n === 29) t.meta = short(LARGE_SUM);
      tables.push(t);
      continue;
    }
    const who = OTHERS[n % OTHERS.length];
    const t: T = { id: `t${n}`, area, name, whose: "other", line: who, initial: who[0] };
    const roll = r();
    if (roll < 0.12) t.band = { kind: "late", word: en.table.band.late, minutes: minutesShort(20 + Math.floor(r() * 20)) };
    else if (roll < 0.24) t.band = { kind: "ready", word: en.table.band.ready, minutes: minutesShort(1 + Math.floor(r() * 9)) };
    else if (roll < 0.3) t.band = { kind: "bill", word: en.table.band.bill, minutes: minutesShort(2 + Math.floor(r() * 8)) };
    if (!late && n === 7) Object.assign(t, { whose: "booked", line: en.table.bookedAt("20:30"), meta: "20:30", band: undefined, initial: undefined });
    if (!late && n === 45) Object.assign(t, { whose: "closed", line: en.table.closed, meta: undefined, band: undefined, initial: undefined });
    if (!late && n === 50) Object.assign(t, { whose: "paid", line: en.table.paid, meta: minutesShort(3), band: { kind: "paid", word: en.table.paid }, initial: undefined });
    tables.push(t);
  }
  const tabCount = late ? 50 : 6;
  const tabs: T[] = Array.from({ length: tabCount }, (_, i) => {
    const no = 200 + i;
    const mineTab = i % 7 === 0;
    const who = OTHERS[i % OTHERS.length];
    return {
      id: `tab${no}`,
      area: "tabs",
      name: en.table.tab(String(no)),
      kind: "tab" as const,
      whose: mineTab ? ("mine" as const) : ("other" as const),
      meta: short(String(Math.round(20 + r() * 400) * 1000)),
      line: i === 3 ? LONG_NAME : mineTab ? en.table.guests(2 + (i % 4)) : who,
      initial: mineTab ? undefined : who[0],
    };
  });
  const taken = tables.filter((t) => t.whose !== "free" && t.whose !== "closed").length;
  const myTables = tables.filter((t) => t.whose === "mine");
  const freeTables = tables.filter((t) => t.whose === "free");
  const count = (k: string) => [...tables, ...tabs].filter((t) => t.whose === "mine" && t.band?.kind === k).length;
  const sections: FloorSection[] = [
    ...AREAS.map((a) => {
      const L = tables.filter((t) => t.area === a.id);
      return { key: a.id, head: a.n, sub: `${L.length} tables, ${L.filter((t) => t.whose === "free").length} free`, tables: L.map(({ area: _a, ...t }) => t) };
    }),
    { key: "tabs", head: "Tabs", sub: `${tabs.length} tabs`, tables: tabs.map(({ area: _a, ...t }) => t), add: en.table.newTab },
  ];
  const counts: FloorCount[] = [
    { key: "mine", label: en.floor.yoursAndFree, count: myTables.length + freeTables.length },
    { key: "all", label: en.floor.all, count: tables.length + tabs.length },
    { key: "late", label: en.floor.late, count: count("late"), dot: "late" },
    { key: "ready", label: en.floor.ready, count: count("ready"), dot: "ready" },
    { key: "bill", label: en.floor.bill, count: count("bill"), dot: "bill" },
  ];
  const jumps: FloorJump[] = [
    ...AREAS.map((a) => ({ key: a.id, label: a.n, small: `${tables.filter((t) => t.area === a.id && t.whose === "free").length} free` })),
    { key: "tabs", label: "Tabs", small: String(tabs.length) },
  ];

  const DISHES = ["Beef skewers", "Chicken wings", "Calamari", "Patatas bravas", "Grilled tilapia", "Goat stew", "Chips", "Matooke", "Garlic prawns", "Pork ribs"];
  const CHOICES = ["Medium, chips", "No onion", "Well done, salad", "Hot", "Extra lime", ""];
  const nTickets = late ? 62 : 16;
  const tickets: BoardTicket[] = Array.from({ length: nTickets }, (_, i) => {
    const waited = late ? Math.floor(r() * 46) : [34, 31, 22, 19, 17, 15, 12, 11, 9, 8, 6, 4, 2, 1, 1, 0][i];
    const usual = 14 + (i % 3) * 3;
    const l = lane({ waited, usual, grace: 8, first: i === 5 });
    const n = [24, 26, 28, 31, 3, 9, 14, 44, 47, 36, 38, 52, 17, 20, 55, 41][i % 16] + (late ? Math.floor(i / 16) : 0);
    const dishes = Array.from({ length: 1 + (i % 4) }, (_, k) => ({ qty: 1 + ((i + k) % 3), name: DISHES[(i * 3 + k) % DISHES.length], choices: CHOICES[(i + k) % CHOICES.length] || undefined }));
    const warnings = i % 9 === 2 ? [{ kind: "allergy" as const, text: en.ticket.allergy("peanuts") }] : i === 5 ? [{ kind: "again" as const, text: en.ticket.again("dropped") }] : [];
    // the drawing's head (kitchen.js mins): "new" under a minute, "9 min late" once late, else "12 min"
    const said = waited < 1 ? en.ticket.lanes.new : l === "late" || l === "first" ? en.ticket.lateBy(Math.max(1, waited - usual)) : en.ticket.waited(waited);
    return { id: `k${i}`, name: String(n), lane: l, waited: said, waitedMin: waited, pace: waited / usual, who: OTHERS[i % 4], dishes, warnings };
  });
  return { label: at, clock: at, counts, jumps, sections, tickets, tabs: tabs.length, taken };
}
