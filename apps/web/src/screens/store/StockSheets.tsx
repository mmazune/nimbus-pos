/**
 * T8 phase 5 — the sheets the stock screens share.
 *
 * ReceiveSheet (drawings Request-Received-Short, Chef-Request-Phone): the chef or bartender checks
 * what arrived line by line (what was issued, already filled in; type less when it came short) and
 * signs it with their own PIN (T6 D21: the receiver's own PIN). The short stays on the trip as a
 * loss until a count of that store closes it.
 *
 * TakeOutSheet (drawings Take-Out-Terminal, Chef-Waste-Phone): item, amount, one of the fixed
 * reasons (R21); staff meal asks for whom; above the venue's limit a supervisor types their PIN
 * here (T6 D19).
 *
 * PINs live in component state only, drawn as dots, cleared after every try, sent once.
 */
import { useMemo, useState } from "react";

import { Button, Field, OptionTile, PinDots, PinKeys, Sheet, Text, type SheetPlacement } from "@/components/kit";

import { amountWords, codeOf, receiveRequest, takeOut, TAKE_OUT_WORDS, typedAmount, type Ctx, type Level, type StoreRequest, type TakeOutReason } from "./stock-data";

function shillings(v: unknown) {
  const n = Number(v);
  return Number.isFinite(n) ? `UGX ${Math.round(Math.abs(n)).toLocaleString("en-GB")}` : "";
}

export function ReceiveSheet({ ctx, placement, request, names, onClose, onDone }: { ctx: Ctx; placement: SheetPlacement; request: StoreRequest; names: Map<string, { name: string; kind: Level["kind"] }>; onClose: () => void; onDone: (r: StoreRequest) => void }) {
  const [step, setStep] = useState<"check" | "pin">("check");
  const [typed, setTyped] = useState<Record<string, string>>(() =>
    Object.fromEntries(request.lines.map((l) => [l.id, String((l.issued ?? l.requested) / 1000)])),
  );
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const short = request.lines.some((l) => Number(typed[l.id] ?? 0) * 1000 < (l.issued ?? l.requested));

  async function sign() {
    setBusy(true);
    setError(null);
    const p = pin;
    setPin("");
    try {
      const lines = request.lines.map((l) => {
        const kind = names.get(l.inventoryItemId)?.kind ?? null;
        const t = typedAmount(typed[l.id] ?? "0", kind);
        return { lineId: l.id, amount: t.amount, unit: t.unit };
      });
      const r = await receiveRequest(ctx, request.id, p, lines);
      onDone(r);
    } catch (e) {
      const { status, code } = codeOf(e);
      setError(
        code === "NOT_A_RECEIVER"
          ? "That PIN cannot receive for this store. The chef or bartender types their own."
          : status === 401
            ? "That PIN is not right. Type it again."
            : status === 409
              ? "This request has already been received."
              : "Nothing was received. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      placement={placement}
      title={step === "check" ? "What arrived?" : "Sign with your PIN"}
      summary={step === "check" ? "What was sent is filled in. Type less where it came short." : short ? "It came short. The gap stays on this trip until a count." : "Everything arrived."}
      onClose={onClose}
      footer={
        <>
          <Button tone="text" onClick={step === "pin" ? () => setStep("check") : onClose}>{step === "pin" ? "Back" : "Cancel"}</Button>
          <span className="flex-1" />
          {step === "check" ? (
            <Button tone="filled" onClick={() => setStep("pin")}>{short ? "Received short" : "Received in full"}</Button>
          ) : (
            <Button tone="filled" disabled={busy || pin.length < 6} onClick={() => void sign()}>{busy ? "Checking…" : "Receive"}</Button>
          )}
        </>
      }
    >
      {step === "check" ? (
        <div className="flex flex-col gap-kit-12" data-store-receive-lines>
          {request.lines.map((l) => {
            const n = names.get(l.inventoryItemId);
            return (
              <div key={l.id} className="grid grid-cols-2 items-end gap-kit-12">
                <div className="flex flex-col">
                  <Text variant="row">{n?.name ?? "An item"}</Text>
                  <Text variant="sup" tone="muted">{`Sent ${amountWords(l.issued ?? l.requested, n?.kind)}`}</Text>
                </div>
                <Field label={`Arrived, ${n?.kind === "WEIGHT" ? "kg" : n?.kind === "VOLUME" ? "L" : "pieces"}`} value={typed[l.id] ?? ""} onChange={(v) => setTyped((t) => ({ ...t, [l.id]: v.replace(/[^\d.]/g, "") }))} inputMode="decimal" />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-kit-16 sm:grid-cols-2 sm:gap-kit-24" data-store-receive-pin>
          <div className="flex flex-col gap-kit-8">
            {request.lines.map((l) => {
              const n = names.get(l.inventoryItemId);
              const got = Number(typed[l.id] ?? 0) * 1000;
              const sent = l.issued ?? l.requested;
              return (
                <div key={l.id} className="flex items-baseline justify-between gap-kit-12">
                  <Text variant="body">{n?.name ?? "An item"}</Text>
                  <Text variant="body" strong tone={got < sent ? "red" : "text"}>{`${amountWords(got, n?.kind)} of ${amountWords(sent, n?.kind)}`}</Text>
                </div>
              );
            })}
            <Text variant="sup" tone="muted">Type your own PIN. Your name goes on what arrived.</Text>
          </div>
          <div className="flex flex-col gap-kit-12">
            <PinDots length={Math.max(6, pin.length)} filled={pin.length} bad={Boolean(error) && !pin} />
            {error ? <Text variant="sup" tone="red" align="center">{error}</Text> : null}
            <PinKeys disabled={busy} onDigit={(d) => { setError(null); setPin((p) => (p.length < 8 ? p + d : p)); }} onBack={() => setPin((p) => p.slice(0, -1))} onClear={() => setPin("")} />
          </div>
        </div>
      )}
    </Sheet>
  );
}

const REASONS: TakeOutReason[] = ["SPOILED_OR_EXPIRED", "BURNT_DROPPED_OR_BROKEN", "STAFF_MEAL", "MISSING", "RETURNED_TO_SUPPLIER"];

export function TakeOutSheet({ ctx, placement, items, onClose, onDone }: { ctx: Ctx; placement: SheetPlacement; items: Level[]; onClose: () => void; onDone: (words: string) => void }) {
  const [query, setQuery] = useState("");
  const [item, setItem] = useState<Level | null>(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState<TakeOutReason | null>(null);
  const [forWhom, setForWhom] = useState("");
  const [note, setNote] = useState("");
  const [needPin, setNeedPin] = useState<{ value: string; limit: string } | null>(null);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const found = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...new Map(items.map((i) => [i.inventoryItemId, i])).values()];
    return (q ? list.filter((i) => i.name?.toLowerCase().includes(q)) : list).slice(0, 6);
  }, [items, query]);
  const unit = item?.kind === "WEIGHT" ? "kg" : item?.kind === "VOLUME" ? "L" : "pieces";

  async function send(withPin?: string) {
    if (!item || !reason) return;
    setBusy(true);
    setError(null);
    try {
      const t = typedAmount(amount, item.kind);
      await takeOut(ctx, { inventoryItemId: item.inventoryItemId, amount: t.amount, unit: t.unit, reason, ...(note.trim() ? { note: note.trim() } : {}), ...(reason === "STAFF_MEAL" ? { forWhom: forWhom.trim() } : {}), ...(withPin ? { supervisorPin: withPin } : {}) });
      onDone(`${amount} ${unit} of ${item.name} taken out: ${TAKE_OUT_WORDS[reason].toLowerCase()}.`);
    } catch (e) {
      const { status, code, details } = codeOf(e);
      if (code === "NEEDS_SUPERVISOR_PIN") setNeedPin({ value: String((details as { value?: unknown } | null)?.value ?? ""), limit: String((details as { limit?: unknown } | null)?.limit ?? "") });
      else setError(status === 401 ? "That PIN is not right. A supervisor types their own." : status === 403 ? "That PIN cannot approve this." : status === 400 ? "Check the amount and the reason." : "Nothing was taken out. Try again.");
    } finally {
      setPin("");
      setBusy(false);
    }
  }

  if (needPin) {
    return (
      <Sheet
        placement={placement}
        title="A supervisor’s PIN is needed"
        summary={`${amount} ${unit} of ${item?.name} · worth ${shillings(needPin.value)}, over the ${shillings(needPin.limit)} limit`}
        onClose={() => setNeedPin(null)}
        footer={
          <>
            <Button tone="text" onClick={() => setNeedPin(null)}>Back</Button>
            <span className="flex-1" />
            <Button tone="filled" disabled={busy || pin.length < 6} onClick={() => void send(pin)}>{busy ? "Checking…" : "Take it out"}</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-kit-16 sm:grid-cols-2 sm:gap-kit-24" data-takeout-pin>
          <Text variant="sup" tone="muted">Any supervisor on shift types their own PIN here. Their name goes on it with yours.</Text>
          <div className="flex flex-col gap-kit-12">
            <PinDots length={Math.max(8, pin.length)} filled={pin.length} bad={Boolean(error) && !pin} />
            {error ? <Text variant="sup" tone="red" align="center">{error}</Text> : null}
            <PinKeys disabled={busy} onDigit={(d) => { setError(null); setPin((p) => (p.length < 8 ? p + d : p)); }} onBack={() => setPin((p) => p.slice(0, -1))} onClear={() => setPin("")} />
          </div>
        </div>
      </Sheet>
    );
  }

  const ready = Boolean(item && reason && Number(amount) > 0 && (reason !== "STAFF_MEAL" || forWhom.trim()));
  return (
    <Sheet
      placement={placement}
      title="Take out of stock"
      summary="Only for what leaves without being sold. A sale takes its own stock."
      onClose={onClose}
      footer={
        <>
          <Button tone="text" onClick={onClose}>Cancel</Button>
          <span className="flex-1" />
          <Button tone="filled" disabled={!ready || busy} onClick={() => void send()}>{busy ? "Saving…" : item && amount ? `Take out ${amount} ${unit}` : "Take out"}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-kit-12" data-takeout>
        {item ? (
          <div className="flex items-center justify-between gap-kit-12">
            <Text variant="row">{item.name}</Text>
            <Button tone="text" onClick={() => setItem(null)}>Change</Button>
          </div>
        ) : (
          <>
            <Field label="Item" value={query} onChange={setQuery} placeholder="Type to find it" search />
            <div className="grid grid-cols-2 gap-kit-8" data-takeout-items>
              {found.map((i) => (
                <OptionTile key={i.inventoryItemId} label={i.name} second={`${amountWords(i.onHand, i.kind)} here`} onClick={() => setItem(i)} />
              ))}
            </div>
          </>
        )}
        <Field label={`How much, ${unit}`} value={amount} onChange={(v) => setAmount(v.replace(/[^\d.]/g, ""))} inputMode="decimal" required />
        <Text variant="sup" strong>Why</Text>
        <div className="grid grid-cols-2 gap-kit-8">
          {REASONS.map((r) => (
            <OptionTile key={r} label={TAKE_OUT_WORDS[r]} current={reason === r} onClick={() => setReason(r)} />
          ))}
        </div>
        {reason === "STAFF_MEAL" ? <Field label="For whom" value={forWhom} onChange={setForWhom} required /> : null}
        <Field label="Note" value={note} onChange={setNote} placeholder="Optional" />
        {error ? <Text variant="sup" tone="red">{error}</Text> : null}
      </div>
    </Sheet>
  );
}
