/**
 * T11 phase 4 — the money exceptions a table can take (07 "Sensitive actions": flexible, but never
 * silent), as steps inside the table actions sheet (never a sheet from a sheet). No drawing exists
 * for the first three, so each is a kit sheet with one filled button (T11 decision 12):
 *
 *   Open item     a name and a price; a waiter adds it up to the venue's cap, above it a supervisor
 *                 types their PIN on this screen (the server answers NEEDS_SUPERVISOR_PIN with the cap).
 *   Change price  one line, the new price and why, always with a supervisor's PIN.
 *   On the house  one line, given away with a reason (supervisor, manager); a staff meal also names
 *   Staff meal    who ate it. Neither is a discount.
 *   Walk-out      the manager closes an unpaid table with a reason; what was left is its own total.
 *                 This one has a drawing (Walk-Out, Walk-Out-Phone) and is built to it; the manager
 *                 reaches it from T10's floor, which mounts this order screen.
 *
 * Each is recorded by the server with who, why and the amounts, and shows on the Exceptions report.
 */
import { useState } from "react";

import { Button, Field, OptionTile, OrderLine, PinDots, PinKeys, Sheet, Text, type SheetPlacement } from "@/components/kit";

import { errorWords } from "../../shared/words";
import { groupShillings, toMinor } from "../data/money";
import { choicesText, serverCode, type OrderLineModel } from "../data/order";
import { changeLinePrice, giveLine, openItem, walkOut } from "../data/exceptions";

type Ctx = { token: string; branchId: string };
export type ExceptionKind = "openItem" | "price" | "give" | "walkOut";

type Props = {
  kind: ExceptionKind;
  placement: SheetPlacement;
  ctx: Ctx | null;
  orderId: string | null;
  title: string;
  /** Every line on the order; lines that are saved and not voided can be priced or given. */
  lines: OrderLineModel[];
  /** What is still owed (minor units), for the walk-out's words. */
  totalMinor: number;
  back: React.ReactNode;
  onDone: (outcome: { leave: boolean; message: string }) => void;
  onClose: () => void;
};

const digits = (v: string) => v.replace(/\D/g, "").slice(0, 9);

const WALK_WORDS = { LEFT: "Left without paying", PRINTED: "Left while the bill was printed", OTHER: "Something else" } as const;

function details(e: unknown): Record<string, unknown> {
  const d = e && typeof e === "object" && "details" in e ? (e as { details?: unknown }).details : null;
  return d && typeof d === "object" ? (d as Record<string, unknown>) : {};
}

function pinWords(e: unknown): string {
  const code = serverCode(e);
  const status = e && typeof e === "object" && "status" in e ? Number((e as { status: unknown }).status) : 0;
  if (code === "PIN_TRIES_USED" || status === 429) return "Too many wrong PINs on this terminal. Wait a few minutes or ask in Approvals.";
  if (code === "PIN_NOT_RECOGNISED" || status === 401) return "That PIN is not recognised. A supervisor types their own PIN.";
  if (code === "NEEDS_SUPERVISOR" || code === "NEEDS_SUPERVISOR_PIN") return "That PIN cannot approve this. A supervisor types their own PIN.";
  return errorWords(e, "That did not go through. Try again.");
}

/** The supervisor's PIN, typed on this screen; it lives only in this component and is cleared after each try. */
function PinBox({ pin, setPin, busy, bad, label }: { pin: string; setPin: (f: (p: string) => string) => void; busy: boolean; bad: boolean; label: string }) {
  return (
    <div className="flex flex-col gap-kit-12" data-exception-pin>
      <Text variant="row">{label}</Text>
      <PinDots length={Math.max(8, pin.length)} filled={pin.length} bad={bad && !pin} />
      <PinKeys disabled={busy} onDigit={(d) => setPin((p) => (p.length < 8 ? p + d : p))} onBack={() => setPin((p) => p.slice(0, -1))} onClear={() => setPin(() => "")} />
    </div>
  );
}

export function ExceptionStep({ kind, placement, ctx, orderId, title, lines, totalMinor, back, onDone, onClose }: Props) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [station, setStation] = useState<"KITCHEN" | "BAR">("KITCHEN");
  const [reason, setReason] = useState("");
  const [forWhom, setForWhom] = useState("");
  const [give, setGive] = useState<"ON_THE_HOUSE" | "STAFF_MEAL">("ON_THE_HOUSE");
  const [line, setLine] = useState<OrderLineModel | null>(null);
  const [pin, setPin] = useState("");
  const [cap, setCap] = useState<string | null>(null);
  const [pinStep, setPinStep] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pickable = lines.filter((l) => l.serverId && l.state !== "voided");
  const [walkWhy, setWalkWhy] = useState<"LEFT" | "PRINTED" | "OTHER">("LEFT");
  const [lastSeen, setLastSeen] = useState("");

  async function run(fn: () => Promise<unknown>, outcome: { leave: boolean; message: string }, withPin: boolean) {
    if (!ctx || !orderId || busy) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
      onDone(outcome);
    } catch (e) {
      const code = serverCode(e);
      if (kind === "openItem" && code === "NEEDS_SUPERVISOR_PIN" && !withPin) {
        const c = details(e).cap;
        setCap(typeof c === "string" || typeof c === "number" ? String(c) : "");
      } else {
        setError(withPin ? pinWords(e) : errorWords(e, "That did not go through. Try again."));
      }
    } finally {
      setPin("");
      setBusy(false);
    }
  }

  const linePicker = (what: string) => (
    <Sheet placement={placement} title={what} summary="Tap the line." onClose={onClose} footer={<>{back}</>}>
      <div className="flex flex-col" data-exception-pick={kind}>
        {pickable.map((l) => (
          <OrderLine key={l.key} flush quantity={l.quantity} name={l.name} choices={choicesText(l) || undefined} price={l.priceKnown === false ? "" : groupShillings(l.lineMinor)} state={l.state === "unsent" ? "notSent" : "sent"} onClick={() => setLine(l)} />
        ))}
      </div>
      {pickable.length === 0 ? <Text variant="sup" tone="muted">Nothing is saved on this table yet.</Text> : null}
    </Sheet>
  );

  if (kind === "openItem") {
    const shillings = Number(price || 0);
    const ready = name.trim().length >= 2 && shillings > 0;
    const needPin = cap !== null;
    // The name is on the sheet already; the button says what it costs (it must fit a phone's footer).
    const label = ready ? `Add · UGX ${groupShillings(shillings * 100)}` : "Name it and price it";
    return (
      <Sheet
        placement={placement}
        title="Open item"
        summary={needPin ? `Above the UGX ${groupShillings(toMinor(cap) ?? 0)} cap a supervisor types their PIN.` : "Something not on the menu. Its name and price are saved with your name."}
        onClose={onClose}
        footer={
          <>
            {back}
            <span className="flex-1" />
            <Button tone="filled" disabled={!ready || busy || (needPin && pin.length < 6)} onClick={() => void run(() => openItem(ctx as Ctx, orderId as string, { name: name.trim(), price: String(shillings), station, ...(needPin ? { supervisorPin: pin } : {}) }), { leave: false, message: `${name.trim()} added` }, needPin)}>
              {busy ? "Saving…" : label}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-kit-12" data-exception-step="openItem">
          {needPin ? (
            // With the PIN pad the fields fold to one line, so the pad and the button fit a phone.
            <div className="flex items-center justify-between gap-kit-12 rounded-kit-control bg-kit-canvas px-kit-16 py-kit-12">
              <Text variant="body" strong>{name.trim()}</Text>
              <Button tone="text" onClick={() => setCap(null)}>Change</Button>
            </div>
          ) : (
            <>
              <Field label="What it is" required value={name} placeholder="Birthday cake, cutting" onChange={(v) => setName(v.slice(0, 80))} />
              <Field label="Price, UGX" required value={price ? groupShillings(Number(price) * 100) : ""} inputMode="numeric" placeholder="15,000" onChange={(v) => { setCap(null); setPrice(digits(v)); }} />
              <div className="grid grid-cols-2 gap-kit-8">
                <OptionTile label="Kitchen" current={station === "KITCHEN"} onClick={() => setStation("KITCHEN")} />
                <OptionTile label="Bar" current={station === "BAR"} onClick={() => setStation("BAR")} />
              </div>
            </>
          )}
          {needPin ? <PinBox pin={pin} setPin={setPin} busy={busy} bad={Boolean(error)} label="Supervisor’s PIN" /> : null}
          {error ? <Text variant="sup" tone="red">{error}</Text> : null}
        </div>
      </Sheet>
    );
  }

  if (kind === "price") {
    if (!line) return linePicker("Change a price");
    const unit = line.quantity > 0 ? Math.round(line.lineMinor / line.quantity) : line.lineMinor;
    const shillings = Number(price || 0);
    const filledIn = price !== "" && reason.trim().length >= 3;
    const ready = filledIn && pin.length >= 6;
    return (
      <Sheet
        placement={placement}
        title={`Change the price · ${line.name}`}
        summary={`Now UGX ${groupShillings(unit)} each. A supervisor types their PIN; the old and new price and why are saved.`}
        onClose={onClose}
        footer={
          <>
            {back}
            <span className="flex-1" />
            {pinStep ? (
              <Button tone="filled" disabled={!ready || busy} onClick={() => void run(() => changeLinePrice(ctx as Ctx, orderId as string, line.serverId as string, { price: String(shillings), reason: reason.trim(), supervisorPin: pin }), { leave: false, message: `${line.name} is now UGX ${groupShillings(shillings * 100)}` }, true)}>
                {busy ? "Saving…" : `Set UGX ${groupShillings(shillings * 100)}`}
              </Button>
            ) : (
              <Button tone="filled" disabled={!filledIn} onClick={() => setPinStep(true)}>
                {price ? "Next: the supervisor’s PIN" : "Type the new price"}
              </Button>
            )}
          </>
        }
      >
        <div className="flex flex-col gap-kit-12" data-exception-step="price">
          {pinStep ? (
            <>
              <div className="flex items-center justify-between gap-kit-12 rounded-kit-control bg-kit-canvas px-kit-16 py-kit-12">
                <Text variant="body" strong>{`UGX ${groupShillings(shillings * 100)} · ${reason.trim()}`}</Text>
                <Button tone="text" onClick={() => setPinStep(false)}>Change</Button>
              </div>
              <PinBox pin={pin} setPin={setPin} busy={busy} bad={Boolean(error)} label="Supervisor’s PIN" />
            </>
          ) : (
            <>
              <Field label="New price each, UGX" required value={price ? groupShillings(Number(price) * 100) : ""} inputMode="numeric" placeholder={groupShillings(unit)} onChange={(v) => setPrice(digits(v))} />
              <Field label="Why" required value={reason} placeholder="Served cold" onChange={setReason} />
            </>
          )}
          {error ? <Text variant="sup" tone="red">{error}</Text> : null}
        </div>
      </Sheet>
    );
  }

  if (kind === "give") {
    if (!line) return linePicker("On the house or a staff meal");
    const ready = reason.trim().length >= 3 && (give === "ON_THE_HOUSE" || forWhom.trim().length > 0);
    const word = give === "ON_THE_HOUSE" ? "on the house" : "a staff meal";
    return (
      <Sheet
        placement={placement}
        title={`${line.name} · ${word}`}
        summary="Not charged and not a discount. The reason is saved with your name."
        onClose={onClose}
        footer={
          <>
            {back}
            <span className="flex-1" />
            <Button tone="filled" disabled={!ready || busy} onClick={() => void run(() => giveLine(ctx as Ctx, orderId as string, line.serverId as string, { kind: give, reason: reason.trim(), ...(give === "STAFF_MEAL" ? { forWhom: forWhom.trim() } : {}) }), { leave: false, message: `${line.name} is ${word}` }, false)}>
              {busy ? "Saving…" : give === "ON_THE_HOUSE" ? "Give it on the house" : "Record the staff meal"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-kit-12" data-exception-step="give">
          <div className="grid grid-cols-2 gap-kit-8">
            <OptionTile label="On the house" current={give === "ON_THE_HOUSE"} onClick={() => setGive("ON_THE_HOUSE")} />
            <OptionTile label="Staff meal" current={give === "STAFF_MEAL"} onClick={() => setGive("STAFF_MEAL")} />
          </div>
          <Field label="Why" required value={reason} placeholder={give === "ON_THE_HOUSE" ? "Birthday table" : "Double shift"} onChange={setReason} />
          {give === "STAFF_MEAL" ? <Field label="For whom" required value={forWhom} placeholder="Name and job" onChange={(v) => setForWhom(v.slice(0, 80))} /> : null}
          {error ? <Text variant="sup" tone="red">{error}</Text> : null}
        </div>
      </Sheet>
    );
  }

  // Walk-out (drawing Walk-Out): what happened, last seen, a note; the unpaid amount on the button.
  const story = [walkWhy === "OTHER" ? "" : WALK_WORDS[walkWhy], lastSeen.trim() ? `last seen ${lastSeen.trim()}` : "", reason.trim()].filter(Boolean).join("; ");
  const unpaid = groupShillings(totalMinor);
  return (
    <Sheet
      placement={placement}
      title={`Close ${title} as a walk-out`}
      summary={`UGX ${unpaid} unpaid · manager only`}
      onClose={onClose}
      footer={
        <>
          <Button tone="text" onClick={onClose}>Keep it open</Button>
          <span className="flex-1" />
          <Button tone="filled" disabled={story.length < 3 || busy} onClick={() => void run(() => walkOut(ctx as Ctx, orderId as string, story), { leave: true, message: `${title} closed as a walk-out` }, false)}>
            {busy ? "Saving…" : (
              <>
                {/* The drawing's words on a terminal; a phone's footer has room for the short form. */}
                <span className="hidden sm:inline">Close as walk-out</span>
                <span className="sm:hidden">Walk-out</span>
                {` · UGX ${unpaid}`}
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-kit-12" data-exception-step="walkOut">
        <Text variant="row">What happened</Text>
        <div className="grid grid-cols-1 gap-kit-8 sm:grid-cols-2">
          {(["LEFT", "PRINTED", "OTHER"] as const).map((k) => (
            <OptionTile key={k} label={WALK_WORDS[k]} current={walkWhy === k} onClick={() => setWalkWhy(k)} />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-kit-12 sm:grid-cols-2">
          <Field label="Last seen" value={lastSeen} placeholder="About 21:40, by the door" onChange={(v) => setLastSeen(v.slice(0, 120))} />
          <Field label="Note" required={walkWhy === "OTHER"} value={reason} placeholder="Anything that helps later" onChange={setReason} />
        </div>
        <Text variant="sup" tone="muted">{`The table closes and frees. UGX ${unpaid} is counted as a walk-out, not as a sale or a discount, with your name and reason. Nothing is deleted; the stock used stays used.`}</Text>
        {error ? <Text variant="sup" tone="red">{error}</Text> : null}
      </div>
    </Sheet>
  );
}
