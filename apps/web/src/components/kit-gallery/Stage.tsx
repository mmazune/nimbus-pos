import { useMemo, useState } from "react";

import { StageBoard } from "@/components/kit/stage/StageBoard";
import { StageFloor } from "@/components/kit/stage/StageFloor";
import { StageAdd, StageTable } from "@/components/kit/stage/StageTable";
import { StageTicket } from "@/components/kit/stage/StageTicket";
import { StageWall } from "@/components/kit/stage/StageWall";
import { short } from "@/lib/format";
import { en } from "@/words/en";

import { Frame } from "./Frame";
import { LARGE_SUM, LONG_NAME, house } from "./house";

/** The real case: one house at one hour, filling whatever box it is given. */
export function CaseFloor({ at }: { at: "20:12" | "23:48" }) {
  const h = useMemo(() => house(at), [at]);
  const [chosen, setChosen] = useState("all");
  return (
    <div className="flex h-full min-h-0 flex-col bg-kit-stage px-kit-14 pt-kit-12" data-case={`floor-${at}`}>
      <StageFloor counts={h.counts} chosen={chosen} onChoose={setChosen} jumps={h.jumps} sections={h.sections} none={en.state.empty} />
    </div>
  );
}

export function CaseBoard({ at }: { at: "20:12" | "23:48" }) {
  const h = useMemo(() => house(at), [at]);
  return (
    <div className="h-full min-h-0 overflow-y-auto bg-kit-stage p-kit-12" data-case={`board-${at}`}>
      <StageBoard tickets={h.tickets} onReady={() => undefined} empty={en.state.empty} />
    </div>
  );
}

export function CaseWall({ at }: { at: "20:12" | "23:48" }) {
  const h = useMemo(() => house(at), [at]);
  const [typed, setTyped] = useState("");
  const match = h.tickets.find((t) => t.name === typed);
  const onKey = (k: string) => {
    if (k === "clear") setTyped((v) => v.slice(0, -1));
    else if (k === "enter") setTyped("");
    else setTyped((v) => (v.length < 3 ? v + k : k));
  };
  return (
    <div className="h-full min-h-0" data-case={`wall-${at}`}>
      <StageWall
        place="Kitchen"
        clock={at}
        tickets={h.tickets}
        chosenId={match?.id}
        ready={[{ id: "r1", name: "26", since: "now" }, { id: "r2", name: "Tab 204", since: "3 min" }, { id: "r3", name: "44", since: "6 min" }]}
        served={[{ id: "s1", name: "31", at: "20:05" }, { id: "s2", name: "9", at: "20:01" }]}
        typed={typed}
        says={typed ? (match ? "Now Enter: it is ready" : en.wall.noSuchTicket(typed)) : en.wall.typeNumber}
        tone={typed ? (match ? "go" : "no") : "plain"}
        onKey={onKey}
        toMake={["6 Beef skewers", "4 Chips", "3 Calamari"]}
        soldOut={["Goat stew"]}
        onlyLeft={["Tilapia 3"]}
      />
    </div>
  );
}

const STATES = [
  { id: "mine", name: "24", whose: "mine", meta: "182K", line: "4 guests" },
  { id: "late", name: "24", whose: "mine", meta: "182K", line: "4 guests", band: { kind: "late", word: "Food late", minutes: "31m" } },
  { id: "ready", name: "26", whose: "mine", meta: "96K", line: "2 guests", band: { kind: "ready", word: "Food ready", minutes: "4m" } },
  { id: "bill", name: "28", whose: "mine", meta: "244K", line: "6 guests", band: { kind: "bill", word: "Bill out", minutes: "6m" } },
  { id: "send", name: "31", whose: "mine", meta: "58K", line: "3 guests", band: { kind: "send", word: "Not sent", minutes: "3m" } },
  { id: "free", name: "12", whose: "free", meta: "Free", line: "4 seats" },
  { id: "other", name: "9", whose: "other", line: "Patience", initial: "P" },
  { id: "other-late", name: "9", whose: "other", line: "Patience", initial: "P", band: { kind: "late", word: "Food late", minutes: "22m" } },
  { id: "other-ready", name: "14", whose: "other", line: "Joel", initial: "J", band: { kind: "ready", word: "Food ready", minutes: "2m" } },
  { id: "booked", name: "7", whose: "booked", meta: "20:30", line: "Booked 20:30" },
  { id: "paid", name: "50", whose: "paid", meta: "3m", line: "Paid", band: { kind: "paid", word: "Paid, to clean" } },
  { id: "closed", name: "45", whose: "closed", line: "Closed tonight" },
  { id: "tab-long", name: "Tab 203", kind: "tab", whose: "mine", meta: short(LARGE_SUM), line: LONG_NAME },
  { id: "large", name: "33", whose: "mine", meta: short(LARGE_SUM), line: "12 guests", band: { kind: "late", word: "Food late", minutes: "1 h 5m" } },
] as const;

export function StageGallery() {
  return (
    <div className="flex flex-col gap-kit-24" data-kit-part="stage-gallery">
      <Frame id="stage-tables" label="Table card · every state · on the stage" width={1366} height={560}>
        <div className="grid min-h-full flex-none grid-cols-kit-floor content-start items-start gap-kit-10 bg-kit-stage p-kit-14">
          {STATES.map(({ id, ...t }) => (
            <StageTable key={id} {...(t as Parameters<typeof StageTable>[0])} />
          ))}
          <StageAdd word={en.table.newTab} />
        </div>
      </Frame>
      <Frame id="stage-tables-phone" label="Table card · phone" width={390} height={760}>
        <div className="grid min-h-full flex-none grid-cols-kit-floor-phone content-start items-start gap-kit-8 bg-kit-stage p-kit-12">
          {STATES.map(({ id, ...t }) => (
            <StageTable key={id} {...(t as Parameters<typeof StageTable>[0])} density="phone" />
          ))}
          <StageAdd word={en.table.newTab} density="phone" />
        </div>
      </Frame>
      <Frame id="stage-tickets" label="Ticket · large, wall and small, in every lane" width={1366} height={520}>
        <div className="grid min-h-full flex-none grid-cols-kit-tickets content-start items-start gap-kit-12 bg-kit-stage p-kit-14">
          {(["first", "late", "soon", "wait", "new"] as const).map((l, i) => (
            <StageTicket
              key={l}
              name={String(24 + i)}
              lane={l}
              waited={i < 2 ? en.ticket.lateBy([14, 11][i]) : en.ticket.waited([16, 9, 1][i - 2])}
              pace={[1.6, 1.4, 0.9, 0.5, 0.05][i]}
              who="Samuel"
              warnings={i === 0 ? [{ kind: "again", text: en.ticket.again("dropped") }] : i === 2 ? [{ kind: "allergy", text: en.ticket.allergy("peanuts") }] : []}
              dishes={[{ qty: 2, name: "Beef skewers", choices: "Medium, chips" }, { qty: 1, name: LONG_NAME }, ...(i === 3 ? [{ qty: 1, name: "Calamari", void: true }] : [])]}
              onReady={() => undefined}
            />
          ))}
          <StageTicket name="44" lane="soon" waited="15 min" pace={0.85} size="small" dishes={[{ qty: 1, name: "Goat stew", choices: "Hot" }]} />
          <StageTicket name="9" lane="late" waited={en.ticket.lateBy(9)} pace={1.5} size="wall" dishes={[{ qty: 3, name: "Chicken wings", choices: "Extra lime" }]} chosen />
        </div>
      </Frame>
      {(["20:12", "23:48"] as const).map((at) => (
        <div key={at} className="flex flex-col gap-kit-16">
          <Frame id={`case-floor-${at}-800`} label={`Saturday 26 December ${at} · the waiter's tablet`} width={800} height={1280}>
            <CaseFloor at={at} />
          </Frame>
          <Frame id={`case-floor-${at}-390`} label={`${at} · the waiter's phone`} width={390} height={844}>
            <CaseFloor at={at} />
          </Frame>
          <Frame id={`case-floor-${at}-1920`} label={`${at} · the till`} width={1920} height={1080}>
            <CaseFloor at={at} />
          </Frame>
          <Frame id={`case-board-${at}`} label={`${at} · the kitchen screen`} width={1366} height={768}>
            <CaseBoard at={at} />
          </Frame>
          <Frame id={`case-wall-${at}`} label={`${at} · the kitchen's television`} width={1920} height={1080}>
            <CaseWall at={at} />
          </Frame>
          <Frame id={`case-wall-${at}-1280`} label={`${at} · the kitchen's television, at the drawing's 1280 × 720`} width={1280} height={720}>
            <CaseWall at={at} />
          </Frame>
        </div>
      ))}
    </div>
  );
}
