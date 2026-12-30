/**
 * Take payment (drawings Cashier-Pay; T8 phase 3: Pay-Card, Pay-Mobile-Money, Pay-Mobile-Pending,
 * Pay-Split-Part, Pay-Paid, Pay-Bill-Changed; R7, the close route and the manual reference).
 *
 * Cash may be more than the bill: the change shows before the payment and again, as the server
 * recorded it, after; cash pays what is left in one close. Card and mobile money are taken on the
 * machine or the guest's phone and recorded here by their code (`/api/payments/manual-reference`):
 * all that is left, or one share of a split, then the next method for the rest. The last part
 * settles the bill. The paid screen shows the receipt as the server holds it.
 *
 * T11 (the money exceptions): the service charge inside the total is named; a tip is recorded at
 * payment when the venue takes tips, kept apart from the sale; mobile money with no message yet is
 * recorded as pending (the table stays open, the cashier is told), then settled by its code or
 * changed to cash.
 *
 * Left out and listed: paying one share in cash before the rest (the cash close takes the whole
 * remainder); a request sent to the guest's phone that waits for the network.
 */
import { useEffect, useState } from "react";

import { Banner, Button, Field, Key, KitIcon, OptionTile, Pill, Segmented, Text } from "@/components/kit";
import { refusalSentence } from "@/lib/api/refusals";
import { shortNumber } from "@/screens/shared/words";

import { formatMoney, groupShillings, shillingsToMinor, type Minor } from "../data/money";
import type { PayMethod, PayResult, ReceiptView, ReferencePayResult } from "../data/order";

type Props = {
  title: string;
  /** What is left to pay: the order's total less payments already posted. */
  totalMinor: Minor;
  paidMinor: Minor;
  /** False until the posted payments are read; nothing can be taken before. */
  ready: boolean;
  /** The person's own till is open: cash needs one (the till counts cash by its open period). null while unknown. */
  tillOpen: boolean | null;
  busy: boolean;
  error: string | null;
  onPay: (payments: Array<{ method: PayMethod; amountMinor: Minor }>) => Promise<PayResult | null>;
  onDone: () => void;
  /** Card and mobile money by reference; resolves after the server answers. */
  onReference?: (p: { method: "CARD" | "MOMO"; amountMinor: Minor; reference: string; payerPhone?: string | null; seen?: "SEEN" | "NOT_SEEN" | null }) => Promise<ReferencePayResult | null>;
  /** The shares a split recorded (amounts), to pay one at a time. */
  shares?: Minor[];
  /** The bill's whole total now, and the total printed on this terminal (if it printed one). */
  billTotalMinor?: Minor;
  printedMinor?: Minor | null;
  /** Read the receipt once paid. */
  loadReceipt?: () => Promise<ReceiptView | null>;
  /** Tells the screen the bill is paid (its title becomes "Paid"). */
  onPaid?: () => void;
  /** The service charge inside the total, and the venue's percentage. */
  serviceChargeMinor?: Minor;
  serviceChargePct?: string | null;
  /** The venue takes tips at payment. */
  tipsOn?: boolean;
  onTip?: (p: { amountMinor: Minor; method: PayMethod }) => Promise<boolean>;
  /** Mobile money with no message yet, recorded as pending; settled by its code or changed to cash. */
  pending?: Array<{ id: string; amountMinor: Minor; createdAt: string | null }>;
  onPending?: (p: { amountMinor: Minor; payerPhone: string | null }) => Promise<boolean>;
  onConfirmPending?: (id: string, reference: string) => Promise<boolean>;
  onPendingToCash?: (id: string, reason: string) => Promise<boolean>;
  /** A manager stops waiting for a payment that will never arrive, with a reason; absent without the right. */
  onCancelPending?: (id: string, reason: string) => Promise<boolean>;
  /** The parts already paid, listed above what is left (Pay-Split-Part). */
  paidParts?: Array<{ id: string; method: string; amountMinor: Minor; checked: boolean }>;
  /** Print the bill again when it changed after printing (Pay-Bill-Changed). */
  onPrintAgain?: () => void;
  /** The version of the bill the server printed last ("Bill changed after version 1"). */
  printedVersion?: number | null;
  /** What changed since the print, in words ("Printed at 20:47 for UGX 98,000. 1 Chocolate cake was added at 20:55."). */
  changedWords?: string | null;
  /** Print the receipt of the paid bill (T13 receipt/print); resolves to words for the person. */
  onPrintReceipt?: () => Promise<string>;
};

/** "Exact", then the next round notes up: 98,000 → 100,000, 150,000, 200,000. */
export function quickAmounts(dueMinor: Minor): Minor[] {
  const step = 1_000_000; // 10,000 shillings
  const big = 5_000_000; // 50,000 shillings
  const out: Minor[] = [];
  let next = Math.ceil(dueMinor / step) * step;
  if (next === dueMinor) next += step;
  out.push(next);
  let up = Math.ceil((next + 1) / big) * big;
  while (out.length < 3) {
    out.push(up);
    up += big;
  }
  return out;
}

const METHODS: Array<{ key: PayMethod; label: string; second: string; icon: "revenue" | "mobileMoney" | "card" }> = [
  { key: "CASH", label: "Cash", second: "Notes and coins", icon: "revenue" },
  { key: "MOMO", label: "Mobile money", second: "On their phone", icon: "mobileMoney" },
  { key: "CARD", label: "Card", second: "Card machine", icon: "card" },
];

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0", "back"];
const METHOD_WORD: Record<string, string> = { CASH: "Cash", CARD: "Card", MOMO: "Mobile money", MOBILE_MONEY: "Mobile money", BANK_TRANSFER: "Bank" };

export function PayPane({ title, totalMinor, paidMinor, ready, tillOpen, busy, error, onPay, onDone, onReference, shares = [], billTotalMinor, printedMinor, loadReceipt, onPaid, serviceChargeMinor = 0, serviceChargePct = null, tipsOn = false, onTip, pending = [], onPending, onConfirmPending, onPendingToCash, onCancelPending, paidParts = [], onPrintAgain, printedVersion = null, onPrintReceipt, changedWords = null }: Props) {
  const [receiptWords, setReceiptWords] = useState<string | null>(null);
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [chosen, setMethod] = useState<PayMethod | null>(null);
  const method: PayMethod = chosen ?? (tillOpen === false ? "CARD" : "CASH");
  const [typed, setTyped] = useState("");
  const [reference, setReference] = useState("");
  const [phone, setPhone] = useState("");
  // T16A part 9: was the money seen arrive on the venue's phone? Asked, never assumed.
  const [seen, setSeen] = useState<"SEEN" | "NOT_SEEN" | null>(null);
  const [shareIdx, setShareIdx] = useState<number | null>(null);
  const [refBusy, setRefBusy] = useState(false);
  const [refError, setRefError] = useState<string | null>(null);
  // The last reference part recorded (Pay-Split-Part / Pay-Mobile-Pending).
  const [part, setPart] = useState<{ method: "CARD" | "MOMO"; amountMinor: Minor; leftMinor: Minor; unverified: boolean } | null>(null);
  const [result, setResult] = useState<{ changeMinor: Minor; method: PayMethod; givenMinor: Minor; unverified: boolean } | null>(null);
  const [receipt, setReceipt] = useState<ReceiptView | null>(null);
  const [tip, setTip] = useState("");
  const [tipOpen, setTipOpen] = useState(false);
  const [tipDone, setTipDone] = useState<string | null>(null);
  const [extraBusy, setExtraBusy] = useState(false);
  const [extraError, setExtraError] = useState<string | null>(null);
  const [pendingCode, setPendingCode] = useState("");
  const [stopping, setStopping] = useState(false);
  const [stopReason, setStopReason] = useState("");
  const due = totalMinor;
  const given = typed ? shillingsToMinor(typed) : 0;
  const change = method === "CASH" && given > due ? given - due : 0;
  const short = method === "CASH" && typed !== "" && given < due;
  const amounts = quickAmounts(due);
  const shareMinor = shareIdx !== null ? Math.min(shares[shareIdx] ?? due, due) : due;
  const changed = printedMinor !== null && printedMinor !== undefined && billTotalMinor !== undefined && printedMinor !== billTotalMinor;

  useEffect(() => {
    if (result) onPaid?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);
  useEffect(() => {
    if (!result || !loadReceipt) return;
    let live = true;
    void loadReceipt().then((r) => live && setReceipt(r));
    return () => {
      live = false;
    };
  }, [result, loadReceipt]);

  const press = (k: string) => {
    if (k === "back") setTyped((t) => t.slice(0, -1));
    else setTyped((t) => (t + k).replace(/^0+(?=\d)/, "").slice(0, 10));
  };

  const take = async () => {
    if (method === "CASH") {
      const amount = typed ? given : due;
      const res = await onPay([{ method, amountMinor: amount }]);
      if (res) setResult({ changeMinor: res.changeMinor ?? 0, method, givenMinor: amount, unverified: false });
      return;
    }
    if (!onReference) {
      const res = await onPay([{ method, amountMinor: due }]);
      if (res) setResult({ changeMinor: 0, method, givenMinor: due, unverified: false });
      return;
    }
    setRefBusy(true);
    setRefError(null);
    try {
      const amount = shareMinor;
      const r = await onReference({ method, amountMinor: amount, reference, payerPhone: method === "MOMO" ? phone.trim() || null : null, seen: method === "MOMO" ? seen : null });
      if (!r) return;
      const unverified = (r.verification ?? "UNVERIFIED") !== "VERIFIED";
      if (r.autoSettled || r.remainingMinor <= 0) setResult({ changeMinor: 0, method, givenMinor: amount, unverified });
      else {
        setPart({ method, amountMinor: amount, leftMinor: r.remainingMinor, unverified });
        setReference("");
        setPhone("");
        setSeen(null);
        setShareIdx(null);
      }
    } catch (e) {
      const status = e && typeof e === "object" && "status" in e ? Number((e as { status: unknown }).status) : 0;
      setRefError(status === 409 ? "That code is already recorded, or the bill is not ready to pay." : status === 400 ? "The amount is more than what is left, or the code is missing." : "The payment was not recorded. Nothing changed. Try again.");
    } finally {
      setRefBusy(false);
    }
  };

  if (result) {
    return (
      <div className="flex min-h-kit-0 min-w-kit-0 flex-1 flex-col items-center gap-kit-16 overflow-y-auto p-kit-24 text-center" data-order-paid>
        <span className="flex h-kit-bubble w-kit-bubble items-center justify-center rounded-kit-full bg-kit-green-t text-kit-green" aria-hidden="true">
          <KitIcon name="done" />
        </span>
        <Text variant="h" as="h2" tone="green">Paid</Text>
        <span className="text-kit-big text-kit-text">{formatMoney(billTotalMinor ?? due)}</span>
        {result.method === "CASH" && result.changeMinor <= 0 ? (
          // T14 (review round 1): no big green "UGX 0" when there is nothing to give.
          <div data-order-change-after>
            <Text variant="body">{`No change to give · cash ${formatMoney(result.givenMinor)}`}</Text>
          </div>
        ) : result.method === "CASH" ? (
          <div className="flex flex-col items-center gap-kit-4 rounded-kit-card bg-kit-green-t px-kit-32 py-kit-20" data-order-change-after>
            <Text variant="row" tone="green">{result.changeMinor > 0 ? "Give this change" : "No change to give"}</Text>
            <span className="text-kit-big text-kit-green">{formatMoney(result.changeMinor)}</span>
            <Text variant="sup" tone="green">{`Cash given ${formatMoney(result.givenMinor)}, as recorded on the payment`}</Text>
          </div>
        ) : (
          <Text variant="body">{`Taken by ${result.method === "CARD" ? "card" : "mobile money"}${result.unverified ? ", recorded by its code" : ""}.`}</Text>
        )}
        <Text variant="sup" tone="muted">{`${title} is free again.`}</Text>
        {receipt ? (
          <div className="flex w-full flex-col gap-kit-4 rounded-kit-card bg-kit-card px-kit-20 py-kit-16 text-left shadow-kit-small md:w-kit-sheet-side" data-order-receipt>
            <Text variant="cap" tone="muted">{receipt.number ? `Receipt · bill ${shortNumber(receipt.number)}` : "Receipt"}</Text>
            {receipt.lines.map((l, i) => (
              <div key={`${l.name}-${i}`} className="flex justify-between gap-kit-12">
                <Text variant="sup">{`${l.quantity} ${l.name}`}</Text>
                <Text variant="sup">{groupShillings(l.totalMinor)}</Text>
              </div>
            ))}
            <div className="flex justify-between gap-kit-12 border-t border-kit-line pt-kit-4">
              <Text variant="body" strong>Total</Text>
              <Text variant="body" strong>{formatMoney(receipt.totalMinor)}</Text>
            </div>
            {(receipt.taxByRate ?? []).filter((t) => t.taxMinor > 0).map((t) => (
              <div key={`vat-${t.ratePct}`} className="flex justify-between gap-kit-12" data-receipt-tax={t.ratePct}>
                <Text variant="sup" tone="muted">{`VAT ${t.ratePct} %, in the prices`}</Text>
                <Text variant="sup" tone="muted">{groupShillings(t.taxMinor)}</Text>
              </div>
            ))}
            {receipt.payments.map((p, i) => (
              // The first payment line starts below a rule when VAT rows sit above it (T16A review).
              <div key={`p-${i}`} className={["flex justify-between gap-kit-12", i === 0 && (receipt.taxByRate ?? []).some((t) => t.taxMinor > 0) ? "border-t border-kit-line pt-kit-4" : ""].join(" ")}>
                <Text variant="sup" tone="muted">{METHOD_WORD[p.method] ?? p.method}</Text>
                <Text variant="sup" tone="muted">{groupShillings(p.amountMinor)}</Text>
              </div>
            ))}
          </div>
        ) : null}
        {receiptWords ? <Text variant="sup" tone="muted">{receiptWords}</Text> : null}
        <div className="flex w-full gap-kit-8 md:w-kit-sheet-side">
          {onPrintReceipt ? (
            <Button
              tone="tonal"
              fill
              disabled={receiptBusy}
              data-action="PRINT_RECEIPT"
              onClick={async () => {
                setReceiptBusy(true);
                try {
                  setReceiptWords(await onPrintReceipt());
                } finally {
                  setReceiptBusy(false);
                }
              }}
            >
              {receiptBusy ? "Printing…" : "Print receipt"}
            </Button>
          ) : null}
          <Button tone="filled" fill onClick={onDone}>
            Back to the floor
          </Button>
        </div>
      </div>
    );
  }

  // T14 (drawing Pay-Bill-Changed, T11 decision 28's lift): the whole payment workspace, under a banner
  // that names what changed since the bill was printed; the printed total struck beside the new one.
  const changedBlock = changed ? (
    // T14 (review round 1): one banner, the printed total in its title and the next version as its
    // action, so the keypad below it fits a 1280 × 800 terminal (its last row was under the pay bar).
    <div className="flex flex-col" data-order-bill-changed>
      <Banner
        tone="amber"
        title={`Bill changed: ${printedVersion ? `version ${printedVersion}` : "the printed bill"} said ${formatMoney(printedMinor ?? 0)}`}
        detail={`${changedWords ?? "Something was added or taken off since."} Tell the guest the new total.`}
        action={onPrintAgain ? { label: printedVersion ? `Print version ${printedVersion + 1}` : "Print the new bill", onClick: onPrintAgain } : undefined}
      />
    </div>
  ) : null;

  const reference_ok = reference.trim().length >= 4;

  async function extra(fn: () => Promise<boolean>, fail: string) {
    if (extraBusy) return false;
    setExtraBusy(true);
    setExtraError(null);
    try {
      const ok = await fn();
      if (!ok) setExtraError(fail);
      return ok;
    } catch (e) {
      // A refusal the server names is said in its own words (the codes among them).
      setExtraError(refusalSentence(e) ?? fail);
      return false;
    } finally {
      setExtraBusy(false);
    }
  }

  // Mobile money waiting for its message: the table stays open until it is settled one way or the other.
  const waiting = pending[0];
  if (waiting && !result) {
    const since = waiting.createdAt ? new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Kampala" }).format(new Date(waiting.createdAt)) : null;
    return (
      <div className="flex min-h-kit-0 min-w-kit-0 flex-1 flex-col" data-order-pay data-order-pending={waiting.id}>
        <div className="flex min-h-kit-0 flex-1 flex-col gap-kit-16 overflow-y-auto p-kit-24 pb-kit-12">
          <div className="flex items-center justify-between gap-kit-12">
            {/* RF N5: more than one waiting is settled one after the other; the count says so. */}
            <Text variant="cap" tone="muted">{pending.length > 1 ? `Mobile money · 1 of ${pending.length} waiting` : "Mobile money"}</Text>
            <Pill tone="amber">{since ? `Pending since ${since}` : "Pending"}</Pill>
          </div>
          <span className="text-kit-big text-kit-text">{formatMoney(waiting.amountMinor)}</span>
          <Text variant="body">{`No message from the network yet. ${title} stays open until it is settled.`}</Text>
          <Field label="Code from the guest’s message" value={pendingCode} onChange={(v) => setPendingCode(v.toUpperCase().replace(/\s+/g, ""))} name="pending-reference" autoComplete="off" />
          <Text variant="sup" tone="muted">If the message never comes and the guest pays cash, change it to cash: the reason is saved with your name.</Text>
          <div className="flex flex-none">
            <Button tone="tonal" fill disabled={extraBusy || tillOpen !== true} onClick={() => void extra(async () => {
              const ok = onPendingToCash ? await onPendingToCash(waiting.id, "The message never came; the guest paid cash") : false;
              if (ok && waiting.amountMinor >= due) setResult({ changeMinor: 0, method: "CASH", givenMinor: waiting.amountMinor, unverified: false });
              return ok;
            }, "It was not changed. Try again.")}>
              {tillOpen === true ? `They paid ${formatMoney(waiting.amountMinor)} in cash` : "Cash needs your till open"}
            </Button>
          </div>
          {onCancelPending ? (
            // The manager's way out when the guest's phone never paid. The payment is
            // marked failed with the reason and the bill can be paid another way, changed or closed.
            stopping ? (
              // flex-none: in this scroller a long pane must scroll, never squash the step's buttons.
              <div className="flex flex-none flex-col gap-kit-8" data-order-stop-waiting>
                <Field label="Why stop waiting" value={stopReason} onChange={setStopReason} name="stop-waiting-reason" placeholder="The guest's phone never paid" />
                {/* A row, as the other buttons here: `fill` stretches across, never down to a strip. */}
                <div className="flex flex-none items-center gap-kit-8">
                  <Button tone="text" onClick={() => { setStopping(false); setStopReason(""); }}>Keep waiting</Button>
                  <Button tone="filled" fill disabled={extraBusy || stopReason.trim().length < 3} onClick={() => void extra(async () => {
                    const ok = await onCancelPending(waiting.id, stopReason.trim());
                    if (ok) { setStopping(false); setStopReason(""); setPendingCode(""); }
                    return ok;
                  }, "It was not stopped. Try again.")}>
                    {`Stop waiting for ${formatMoney(waiting.amountMinor)}`}
                  </Button>
                </div>
                <Text variant="sup" tone="muted">Nothing was taken. The bill stays open for another way to pay; your name and the reason are saved.</Text>
              </div>
            ) : (
              <Button tone="text" onClick={() => setStopping(true)}>Stop waiting for this payment</Button>
            )
          ) : null}
        </div>
        <div className="flex flex-none flex-col gap-kit-8 bg-kit-canvas px-kit-24 pb-kit-16 pt-kit-8" data-order-pay-foot>
          {extraError ? <Text variant="sup" tone="red">{extraError}</Text> : null}
          <div className="flex">
            {/* While "Stop waiting" is open it is the one filled action; the code steps down to tonal. */}
            <Button tone={stopping ? "tonal" : "filled"} fill disabled={extraBusy || pendingCode.trim().length < 4} onClick={() => void extra(async () => {
              const ok = onConfirmPending ? await onConfirmPending(waiting.id, pendingCode.trim()) : false;
              if (ok && waiting.amountMinor >= due) setResult({ changeMinor: 0, method: "MOMO", givenMinor: waiting.amountMinor, unverified: false });
              return ok;
            }, "That code was not accepted. Check it and try again.")}>
              {extraBusy ? "Saving…" : "Record the code"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-kit-0 min-w-kit-0 flex-1 flex-col" data-order-pay>
      <div className="flex min-h-kit-0 flex-1 flex-col gap-kit-16 overflow-y-auto p-kit-24 pb-kit-32">
      {changedBlock}
      {part && !paidParts.length ? (
        <div data-order-part data-order-momo-pending={part.method === "MOMO" && part.unverified ? "" : undefined}>
          <Banner
            tone={part.method === "MOMO" && part.unverified ? "amber" : "green"}
            title={`${formatMoney(part.amountMinor)} paid by ${part.method === "CARD" ? "card" : "mobile money"}. ${formatMoney(part.leftMinor)} left.`}
            detail={part.unverified ? (part.method === "MOMO" ? "Mobile money not yet checked against the statement." : "Recorded by its code; checked against the statement later.") : undefined}
          />
        </div>
      ) : null}
      <div className="flex flex-1 flex-wrap gap-kit-24">
        <div className="flex min-w-kit-0 flex-1 flex-col gap-kit-16">
          <div className="flex flex-col gap-kit-2">
            <Text variant="cap" tone="muted">{part || paidParts.length ? "Left to pay" : "To pay"}</Text>
            <span className="text-kit-big text-kit-text" data-order-to-pay>{ready ? formatMoney(due) : "…"}</span>
            {paidMinor > 0 && !part && !paidParts.length ? <Text variant="sup" tone="muted">{`${formatMoney(paidMinor)} already paid`}</Text> : null}
            {serviceChargeMinor > 0 ? <div data-order-service-charge><Text variant="sup" tone="muted">{`Includes service charge ${formatMoney(serviceChargeMinor)}${serviceChargePct ? ` (${serviceChargePct}%)` : ""}`}</Text></div> : null}
          </div>
          {paidParts.length ? (
            <div className="flex flex-col rounded-kit-control bg-kit-card px-kit-16 py-kit-4 shadow-kit-small" data-order-paid-parts>
              {paidParts.map((pp) => (
                <div key={pp.id} className="flex min-h-kit-row-s items-center justify-between gap-kit-12">
                  <Text variant="body">{`${METHOD_WORD[pp.method] ?? "Payment"} · ${formatMoney(pp.amountMinor)}`}</Text>
                  <Pill tone={pp.checked ? "green" : "amber"}>{pp.checked ? "Paid" : "Paid · not yet checked"}</Pill>
                </div>
              ))}
            </div>
          ) : null}
          <Text variant="sup" strong>{part ? "How do they pay the rest?" : "How are they paying?"}</Text>
          <div className="grid grid-cols-3 gap-kit-8">
            {METHODS.map((m) => (
              <OptionTile
                key={m.key}
                label={m.label}
                second={m.key === "CASH" && tillOpen === false ? "No till open" : m.second}
                icon={m.icon}
                current={method === m.key}
                disabled={m.key === "CASH" && tillOpen !== true}
                onClick={() => {
                  setMethod(m.key);
                  setTyped("");
                  setRefError(null);
                }}
              />
            ))}
          </div>
          {tillOpen === false ? <Text variant="sup" tone="muted">Cash needs your till open: open it under Till. Card and mobile money work without one.</Text> : null}
          {tipsOn && onTip ? (
            <div className="flex flex-col gap-kit-8" data-order-tip>
              {tipDone ? (
                <Text variant="sup" tone="green">{tipDone}</Text>
              ) : tipOpen ? (
                <div className="flex items-end gap-kit-8">
                  <div className="min-w-kit-0 flex-1">
                    <Field label="Tip, UGX" value={tip ? groupShillings(shillingsToMinor(tip)) : ""} inputMode="numeric" placeholder="2,000" onChange={(v) => setTip(v.replace(/\D/g, "").slice(0, 7))} />
                  </div>
                  <Button
                    tone="tonal"
                    disabled={extraBusy || !tip || Number(tip) <= 0}
                    onClick={() =>
                      void extra(async () => {
                        const amountMinor = shillingsToMinor(tip);
                        const ok = await onTip({ amountMinor, method });
                        if (ok) setTipDone(`Tip ${formatMoney(amountMinor)} recorded (${METHOD_WORD[method] ?? method}), kept apart from the bill.`);
                        return ok;
                      }, "The tip was not recorded. If the venue takes no tips at payment, a manager turns them on in Settings.")
                    }
                  >
                    Add the tip
                  </Button>
                </div>
              ) : (
                <div className="flex">
                  <Button tone="text" onClick={() => setTipOpen(true)}>Add a tip</Button>
                </div>
              )}
            </div>
          ) : null}
          {method === "CASH" ? (
            <>
              <Text variant="sup" strong>Cash given</Text>
              <div className="grid grid-cols-4 gap-kit-8" data-order-quick>
                <OptionTile label="Exact" current={typed !== "" && given === due} onClick={() => setTyped(String(Math.trunc(due / 100)))} />
                {amounts.map((a) => (
                  <OptionTile key={a} label={groupShillings(a)} current={given === a} onClick={() => setTyped(String(Math.trunc(a / 100)))} />
                ))}
              </div>
              <div className={["flex items-center justify-between rounded-kit-card px-kit-20 py-kit-20", change > 0 ? "bg-kit-green-t" : "bg-kit-neutral-t"].join(" ")} data-order-change-before>
                <Text variant="row" tone={change > 0 ? "green" : "muted"}>{short ? "Not enough yet" : "Change to give"}</Text>
                <span className={["text-kit-big", change > 0 ? "text-kit-green" : "text-kit-muted"].join(" ")}>{short ? formatMoney(due - given) : formatMoney(change)}</span>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-kit-12" data-order-reference={method}>
              {/* The code first, high on the screen: it is what the cashier types now. */}
              <div className={method === "MOMO" ? "grid grid-cols-1 gap-kit-12 sm:grid-cols-2" : "flex flex-col"}>
                <Field label={method === "CARD" ? "Approval code" : "Code from the guest’s message"} value={reference} onChange={(v) => setReference(v.toUpperCase().replace(/\s+/g, ""))} name="reference" autoComplete="off" required />
                {method === "MOMO" ? <Field label="Their phone" value={phone} onChange={setPhone} inputMode="tel" placeholder="+256 7…" /> : null}
              </div>
              {shares.length > 1 ? (
                <>
                  <Text variant="sup" strong>Which share?</Text>
                  <div className="grid grid-cols-2 gap-kit-8 md:grid-cols-4" data-order-shares>
                    <OptionTile label="All that is left" second={`UGX ${groupShillings(due)}`} current={shareIdx === null} onClick={() => setShareIdx(null)} />
                    {shares.map((m, i) => (
                      <OptionTile key={i} label={`Share ${i + 1}`} second={`UGX ${groupShillings(m)}`} current={shareIdx === i} disabled={m > due} onClick={() => setShareIdx(i)} />
                    ))}
                  </div>
                </>
              ) : null}
              <Text variant="sup" tone="muted">
                {method === "CARD"
                  ? `Run ${formatMoney(shareMinor)} on the card machine, then type the approval code from its slip.`
                  : `The guest sends ${formatMoney(shareMinor)} from their phone. Type the code from their confirmation message.`}
              </Text>
              {method === "MOMO" ? (
                // T16A part 9: whether the money showed on the venue's own phone; nothing is chosen for the cashier.
                // One row, label and choice side by side, so the phone's form still fits its screen.
                <div className="flex items-center justify-between gap-kit-12" data-pay-seen>
                  <Text variant="sup" strong>On the venue’s phone?</Text>
                  <Segmented
                    label="On the venue’s phone?"
                    options={[
                      { key: "SEEN", label: "Seen" },
                      { key: "NOT_SEEN", label: "Not seen" },
                    ]}
                    value={seen ?? ""}
                    onChange={(k) => setSeen(k === "SEEN" ? "SEEN" : "NOT_SEEN")}
                  />
                </div>
              ) : null}
              {method === "MOMO" && onPending ? (
                <div className="flex">
                  <Button tone="tonal" disabled={extraBusy || !ready} data-order-mark-pending onClick={() => void extra(() => onPending({ amountMinor: shareMinor, payerPhone: phone.trim() || null }), "It was not recorded. Try again.")}>
                    {`No message yet: mark ${formatMoney(shareMinor)} pending`}
                  </Button>
                </div>
              ) : null}

            </div>
          )}
        </div>
        {method === "CASH" ? (
          <div className="flex w-full flex-none flex-col gap-kit-8 md:w-kit-sheet-wide-gap" data-order-keypad>
            <div className="flex h-kit-row items-center justify-end rounded-kit-control bg-kit-field px-kit-20">
              <span className="text-kit-key text-kit-text" aria-live="polite">{typed ? groupShillings(given) : "0"}</span>
            </div>
            <div className="grid grid-cols-3 gap-kit-8">
              {KEYS.map((k) => (
                <Key key={k} label={k === "back" ? "⌫" : k} name={k === "back" ? "Delete one digit" : undefined} onPress={() => press(k)} />
              ))}
            </div>
          </div>
        ) : null}
      </div>
      </div>
      {/* The foot stays in view: the one filled button is never below the fold. */}
      <div className="flex flex-none flex-col gap-kit-8 bg-kit-canvas px-kit-24 pb-kit-16 pt-kit-8" data-order-pay-foot>
        {error || refError || extraError ? <Text variant="sup" tone="red">{refError ?? extraError ?? error}</Text> : null}

        <div className="flex">
          <Button
            tone="filled"
            fill
            disabled={busy || refBusy || short || !ready || (method === "CASH" && tillOpen !== true) || (method !== "CASH" && Boolean(onReference) && !reference_ok)}
            onClick={take}
          >
            {busy || refBusy ? "Taking payment…" : `Take ${formatMoney(method === "CASH" ? due : shareMinor)} ${method === "CASH" ? "in cash" : method === "CARD" ? "by card" : "by mobile money"}`}
          </Button>
        </div>
        <Text variant="small" tone="muted" align="center">
          {method === "CASH" ? `Your till counts the cash and ${title} becomes free. The receipt is under Receipts.` : shareMinor < due ? "The rest stays on the bill for the next method." : `${title} becomes free. The receipt is under Receipts.`}
        </Text>
      </div>
    </div>
  );
}
