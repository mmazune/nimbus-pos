/**
 * T11 phase 4 — "Wrong method recorded" (07 Money): a paid bill's payment was put down as the wrong
 * method. Before the till is counted a supervisor confirms with their PIN on this screen; after the
 * count only a manager writes a correction beside the payment (the row itself keeps its method).
 * The server decides which: the first try goes without a PIN and the answer says what is needed.
 */
import { useState } from "react";

import { Button, Field, OptionTile, PinDots, PinKeys, Sheet, Text, type SheetPlacement } from "@/components/kit";

import { groupCents, toCents } from "../floor/floor-model";
import { changeMethod } from "../order/data/exceptions";
import { serverCode } from "../order/data/order";
import { errorWords } from "../shared/words";

type Method = "CASH" | "CARD" | "MOMO";
const WORD: Record<string, string> = { CASH: "Cash", CARD: "Card", MOMO: "Mobile money", MOBILE_MONEY: "Mobile money", BANK_TRANSFER: "Bank" };

type Props = {
  placement: SheetPlacement;
  ctx: { token: string; branchId: string };
  payments: Array<{ id?: string; method?: string | null; amount?: string | number | null }>;
  onClose: () => void;
  onDone: (words: string) => void;
};

export function ChangeMethodSheet({ placement, ctx, payments, onClose, onDone }: Props) {
  const usable = payments.filter((p) => p.id);
  const [paymentId, setPaymentId] = useState<string | null>(usable.length === 1 ? (usable[0].id as string) : null);
  const chosen = usable.find((p) => p.id === paymentId) ?? null;
  const [to, setTo] = useState<Method | null>(null);
  const [reason, setReason] = useState("");
  const [needPin, setNeedPin] = useState(false);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = Boolean(chosen && to && reason.trim().length >= 3 && (!needPin || pin.length >= 6));

  async function send() {
    if (!chosen || !to || busy) return;
    setBusy(true);
    setError(null);
    try {
      await changeMethod(ctx, chosen.id as string, { method: to, reason: reason.trim(), ...(needPin ? { supervisorPin: pin } : {}) });
      onDone(`The payment is now ${WORD[to].toLowerCase()}. The old method and why are saved.`);
    } catch (e) {
      const code = serverCode(e);
      if (code === "NEEDS_SUPERVISOR_PIN" && !needPin) setNeedPin(true);
      else if (code === "NEEDS_MANAGER") setError("The till is counted: only a manager can write a correction now.");
      else if (code === "PIN_NOT_RECOGNISED") setError("That PIN is not recognised. A supervisor types their own PIN.");
      else if (code === "PIN_TRIES_USED") setError("Too many wrong PINs on this terminal. Wait a few minutes.");
      else setError(errorWords(e, "It was not changed. Try again."));
    } finally {
      setPin("");
      setBusy(false);
    }
  }

  return (
    <Sheet
      placement={placement}
      title="Wrong method recorded"
      summary={needPin ? "The till is not counted yet: a supervisor types their PIN." : "Choose the payment and the method it really was."}
      onClose={onClose}
      footer={
        <>
          <Button tone="text" onClick={onClose}>Cancel</Button>
          <span className="flex-1" />
          <Button tone="filled" disabled={!ready || busy} onClick={() => void send()}>
            {busy ? "Saving…" : to ? `Change it to ${WORD[to].toLowerCase()}` : "Choose the method"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-kit-12" data-change-method>
        {needPin ? (
          // With the PIN pad the choices fold to one line, so the pad and the button fit a phone.
          <div className="flex items-center justify-between gap-kit-12 rounded-kit-control bg-kit-canvas px-kit-16 py-kit-12">
            <Text variant="body" strong>{`${WORD[String(chosen?.method ?? "")] ?? "Payment"} → ${to ? WORD[to] : ""} · ${reason.trim()}`}</Text>
            <Button tone="text" onClick={() => setNeedPin(false)}>Change</Button>
          </div>
        ) : null}
        {!needPin && usable.length > 1 ? (
          <div className="grid grid-cols-2 gap-kit-8">
            {usable.map((p) => (
              <OptionTile key={p.id} label={WORD[String(p.method ?? "")] ?? "Payment"} second={`UGX ${groupCents(toCents(p.amount ?? 0))}`} current={paymentId === p.id} onClick={() => { setPaymentId(p.id as string); setTo(null); }} />
            ))}
          </div>
        ) : null}
        {needPin ? null : <Text variant="sup" strong>{chosen ? `It was recorded as ${(WORD[String(chosen.method ?? "")] ?? "another method").toLowerCase()}. It really was` : "Choose the payment first"}</Text>}
        <div className={needPin ? "hidden" : "grid grid-cols-3 gap-kit-8"}>
          {(["CASH", "MOMO", "CARD"] as Method[]).map((m) => (
            <OptionTile key={m} label={WORD[m]} current={to === m} disabled={!chosen || chosen.method === m} onClick={() => setTo(m)} />
          ))}
        </div>
        {needPin ? null : <Field label="Why" required value={reason} placeholder="The guest paid by phone after all" onChange={setReason} />}
        {needPin ? (
          <div className="flex flex-col gap-kit-12" data-change-method-pin>
            <Text variant="row">Supervisor’s PIN</Text>
            <PinDots length={Math.max(8, pin.length)} filled={pin.length} bad={Boolean(error) && !pin} />
            <PinKeys disabled={busy} onDigit={(d) => setPin((p) => (p.length < 8 ? p + d : p))} onBack={() => setPin((p) => p.slice(0, -1))} onClear={() => setPin("")} />
          </div>
        ) : null}
        {error ? <Text variant="sup" tone="red">{error}</Text> : null}
      </div>
    </Sheet>
  );
}
