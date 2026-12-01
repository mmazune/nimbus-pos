/**
 * Take payment (drawings Cashier-Pay; T8 phase 3: Pay-Card, Pay-Mobile-Money, Pay-Mobile-Pending,
 * Pay-Split-Part, Pay-Paid, Pay-Bill-Changed; R7, E1's close route and T6's manual reference).
 *
 * Cash may be more than the bill: the change shows before the payment and again, as the server
 * recorded it, after; cash pays what is left in one close. Card and mobile money are taken on the
 * machine or the guest's phone and recorded here by their code (`/api/payments/manual-reference`):
 * all that is left, or one share of a split, then the next method for the rest. The last part
 * settles the bill. The paid screen shows the receipt as the server holds it.
 *
 * Left out and listed for T9 (no route yet): paying one share in cash before the rest (the cash
 * close takes the whole remainder); a mobile-money request sent to the guest's phone that waits for
 * the network (E13, intents with a live provider) — the "pending" drawn here is the true state of a
 * reference payment: recorded, not yet checked against the network's statement; walk-out; changing
 * the method after the count.
 */
import { useEffect, useState } from "react";

import { Banner, Button, Field, Key, KitIcon, OptionTile, Text } from "@/components/kit";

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
  /** T8: card and mobile money by reference; resolves after the server answers. */
  onReference?: (p: { method: "CARD" | "MOMO"; amountMinor: Minor; reference: string; payerPhone?: string | null }) => Promise<ReferencePayResult | null>;
  /** T8: the shares a split recorded (amounts), to pay one at a time. */
  shares?: Minor[];
  /** T8: the bill's whole total now, and the total printed on this terminal (if it printed one). */
  billTotalMinor?: Minor;
  printedMinor?: Minor | null;
  /** T8: read the receipt once paid. */
  loadReceipt?: () => Promise<ReceiptView | null>;
  /** T8: tells the screen the bill is paid (its title becomes "Paid"). */
  onPaid?: () => void;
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

export function PayPane({ title, totalMinor, paidMinor, ready, tillOpen, busy, error, onPay, onDone, onReference, shares = [], billTotalMinor, printedMinor, loadReceipt, onPaid }: Props) {
  const [chosen, setMethod] = useState<PayMethod | null>(null);
  const method: PayMethod = chosen ?? (tillOpen === false ? "CARD" : "CASH");
  const [typed, setTyped] = useState("");
  const [reference, setReference] = useState("");
  const [phone, setPhone] = useState("");
  const [shareIdx, setShareIdx] = useState<number | null>(null);
  const [refBusy, setRefBusy] = useState(false);
  const [refError, setRefError] = useState<string | null>(null);
  // The last reference part recorded (Pay-Split-Part / Pay-Mobile-Pending).
  const [part, setPart] = useState<{ method: "CARD" | "MOMO"; amountMinor: Minor; leftMinor: Minor; unverified: boolean } | null>(null);
  const [result, setResult] = useState<{ changeMinor: Minor; method: PayMethod; givenMinor: Minor; unverified: boolean } | null>(null);
  const [receipt, setReceipt] = useState<ReceiptView | null>(null);
  const [changedSeen, setChangedSeen] = useState(false);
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
      const r = await onReference({ method, amountMinor: amount, reference, payerPhone: method === "MOMO" ? phone.trim() || null : null });
      if (!r) return;
      const unverified = (r.verification ?? "UNVERIFIED") !== "VERIFIED";
      if (r.autoSettled || r.remainingMinor <= 0) setResult({ changeMinor: 0, method, givenMinor: amount, unverified });
      else {
        setPart({ method, amountMinor: amount, leftMinor: r.remainingMinor, unverified });
        setReference("");
        setPhone("");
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
        {result.method === "CASH" ? (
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
            <Text variant="cap" tone="muted">{receipt.number ? `Receipt ${receipt.number}` : "Receipt"}</Text>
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
            {receipt.payments.map((p, i) => (
              <div key={`p-${i}`} className="flex justify-between gap-kit-12">
                <Text variant="sup" tone="muted">{METHOD_WORD[p.method] ?? p.method}</Text>
                <Text variant="sup" tone="muted">{groupShillings(p.amountMinor)}</Text>
              </div>
            ))}
          </div>
        ) : null}
        <div className="flex w-full md:w-kit-sheet-side">
          <Button tone="filled" fill onClick={onDone}>
            Back to the floor
          </Button>
        </div>
      </div>
    );
  }

  if (changed && !changedSeen) {
    return (
      <div className="flex min-h-kit-0 min-w-kit-0 flex-1 flex-col items-center justify-center gap-kit-16 p-kit-24" data-order-bill-changed>
        <div className="w-full md:w-kit-sheet-side">
          <Banner tone="amber" title="Bill changed" detail="Something was added or taken off after it was printed. Show the guest the new total." />
        </div>
        <div className="grid w-full grid-cols-2 gap-kit-12 md:w-kit-sheet-side">
          <div className="flex flex-col items-center gap-kit-4 rounded-kit-card bg-kit-neutral-t px-kit-16 py-kit-16">
            <Text variant="sup" tone="muted">Printed</Text>
            <span className="text-kit-h text-kit-muted">{formatMoney(printedMinor ?? 0)}</span>
          </div>
          <div className="flex flex-col items-center gap-kit-4 rounded-kit-card bg-kit-amber-t px-kit-16 py-kit-16">
            <Text variant="sup" tone="amber">Now</Text>
            <span className="text-kit-h text-kit-amber">{formatMoney(billTotalMinor ?? 0)}</span>
          </div>
        </div>
        <div className="flex w-full md:w-kit-sheet-side">
          <Button tone="filled" fill onClick={() => setChangedSeen(true)}>
            {`Take ${formatMoney(due)}`}
          </Button>
        </div>
      </div>
    );
  }

  const reference_ok = reference.trim().length >= 4;

  return (
    <div className="flex min-h-kit-0 min-w-kit-0 flex-1 flex-col" data-order-pay>
      <div className="flex min-h-kit-0 flex-1 flex-col gap-kit-16 overflow-y-auto p-kit-24 pb-kit-12">
      {part ? (
        <div data-order-part data-order-momo-pending={part.method === "MOMO" && part.unverified ? "" : undefined}>
          <Banner
            tone="amber"
            title={`${formatMoney(part.amountMinor)} paid by ${part.method === "CARD" ? "card" : "mobile money"}. ${formatMoney(part.leftMinor)} left.`}
            detail={part.unverified ? (part.method === "MOMO" ? "Mobile money not yet checked against the statement." : "Recorded by its code; checked against the statement later.") : undefined}
          />
        </div>
      ) : null}
      <div className="flex flex-1 flex-wrap gap-kit-24">
        <div className="flex min-w-kit-0 flex-1 flex-col gap-kit-16">
          <div className="flex flex-col gap-kit-2">
            <Text variant="cap" tone="muted">{part ? "Left to pay" : "To pay"}</Text>
            <span className="text-kit-big text-kit-text" data-order-to-pay>{ready ? formatMoney(due) : "…"}</span>
            {paidMinor > 0 ? <Text variant="sup" tone="muted">{`${formatMoney(paidMinor)} already paid`}</Text> : null}
          </div>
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
                    <OptionTile label="All that is left" second={groupShillings(due)} current={shareIdx === null} onClick={() => setShareIdx(null)} />
                    {shares.map((m, i) => (
                      <OptionTile key={i} label={`Share ${i + 1}`} second={groupShillings(m)} current={shareIdx === i} disabled={m > due} onClick={() => setShareIdx(i)} />
                    ))}
                  </div>
                </>
              ) : null}
              <Text variant="sup" tone="muted">
                {method === "CARD"
                  ? `Run ${formatMoney(shareMinor)} on the card machine, then type the approval code from its slip.`
                  : `The guest sends ${formatMoney(shareMinor)} from their phone. Type the code from their confirmation message.`}
              </Text>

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
        {error || refError ? <Text variant="sup" tone="red">{refError ?? error}</Text> : null}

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
