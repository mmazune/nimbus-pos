import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Banner, Button, Card, Field, Text } from "@/components/kit";
import { apiRequest, shouldRetryApiRequest } from "@/lib/api/client";

import { groupCents, toCents } from "../floor/floor-model";
import { errorWords, shortNumber } from "../shared/words";
import { live } from "@/lib/api/live";

/**
 * J1 (RF S16 strict): mobile-money refunds that are agreed but not yet sent back. Each waits
 * here until the network's reference for the send is typed; then it becomes a completed refund
 * and counts as money given back. Nothing here sends money: the cashier sends it from the
 * venue's phone and types what the network answered.
 */
export type AwaitingRefund = {
  id: string;
  amount: string;
  reason: string;
  createdAt: string;
  orderId: string;
  orderNumber: string | null;
  approved: boolean;
};

export const AWAITING_KEY = ["t1", "receipts", "awaiting-reference"] as const;

function billNo(n: string | null, id: string) {
  // The bill's short number, as the print queue says it (ORD-000025 is bill 25).
  return shortNumber(n) || id.slice(-6);
}

/** The refunds waiting for their network reference: one query, shared by the card and any count of it. */
export function useAwaitingRefunds(token: string, branch: string, enabled: boolean) {
  return useQuery({
    queryKey: [...AWAITING_KEY, branch],
    enabled,
    queryFn: () => apiRequest<AwaitingRefund[]>("/api/pos/refunds/awaiting-reference", { token, branchId: branch }),
    retry: shouldRetryApiRequest,
    ...live(30_000),
  });
}

export function MoneyToSendBack({ token, branch, enabled }: { token: string; branch: string; enabled: boolean }) {
  const qc = useQueryClient();
  const list = useAwaitingRefunds(token, branch, enabled);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [notSent, setNotSent] = useState<{ id: string; why: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [said, setSaid] = useState<{ id: string; tone: "red" | "green"; text: string } | null>(null);
  const rows = list.data ?? [];
  if (!enabled || !rows.length) return said?.tone === "green" ? <Banner tone="green" title={said.text} /> : null;

  async function save(r: AwaitingRefund) {
    const reference = (typed[r.id] ?? "").trim();
    if (!reference || busy) return;
    setBusy(r.id);
    setSaid(null);
    try {
      await apiRequest(`/api/pos/refunds/${r.id}/reference`, {
        method: "POST",
        token,
        branchId: branch,
        body: { reference },
        headers: { "Idempotency-Key": `j1:refund-reference:${r.id}:${reference.replace(/[^A-Za-z0-9._-]/g, "")}`.slice(0, 128) },
      });
      setTyped((t) => ({ ...t, [r.id]: "" }));
      setSaid({ id: r.id, tone: "green", text: `UGX ${groupCents(toCents(r.amount))} on bill ${billNo(r.orderNumber, r.orderId)} is sent back.` });
      await Promise.all([list.refetch(), qc.invalidateQueries({ queryKey: ["t1", "receipts"] })]);
    } catch (e) {
      setSaid({ id: r.id, tone: "red", text: errorWords(e) || "The reference was not saved. Try again." });
    } finally {
      setBusy(null);
    }
  }

  // J1 (D19): agreed but never sent (the guest left, the number was wrong): it comes off the list
  // with a reason, nothing went back, and the bill can be refunded again.
  async function takeOff(r: AwaitingRefund) {
    const reason = (notSent?.id === r.id ? notSent.why : "").trim();
    if (reason.length < 3 || busy) return;
    setBusy(r.id);
    setSaid(null);
    try {
      await apiRequest(`/api/pos/refunds/${r.id}/not-sent`, {
        method: "POST",
        token,
        branchId: branch,
        body: { reason },
        // The server's fingerprint holds the reason: the same words again send the same key; new words a new one.
        headers: { "Idempotency-Key": `j1:refund-not-sent:${r.id}:${reason.replace(/[^A-Za-z0-9._-]/g, "")}`.slice(0, 128) },
      });
      setNotSent(null);
      setSaid({ id: r.id, tone: "green", text: `UGX ${groupCents(toCents(r.amount))} on bill ${billNo(r.orderNumber, r.orderId)} was not sent; it is off the list.` });
      await Promise.all([list.refetch(), qc.invalidateQueries({ queryKey: ["t1", "receipts"] })]);
    } catch (e) {
      setSaid({ id: r.id, tone: "red", text: errorWords(e) || "Nothing changed. Try again." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card label="Money to send back">
      <div className="flex flex-col gap-kit-12 p-kit-16" data-money-to-send-back>
        <div className="flex items-baseline justify-between gap-kit-12">
          <Text variant="row" as="h2">Money to send back</Text>
          <Text variant="sup" tone="muted">{`${rows.length} mobile money`}</Text>
        </div>
        <Text variant="sup" tone="muted">Send it from the venue’s phone, then type the reference the network sends back. Until then it is not a refund given.</Text>
        {rows.map((r) => (
          <div key={r.id} className="flex flex-col gap-kit-8 border-t border-kit-line pt-kit-12" data-awaiting-refund={r.id}>
            <div className="flex items-center justify-between gap-kit-12">
              <Text variant="body" strong>{`Bill ${billNo(r.orderNumber, r.orderId)} · ${r.reason}`}</Text>
              <Text variant="body" strong>{`UGX ${groupCents(toCents(r.amount))}`}</Text>
            </div>
            {r.approved ? (
              <div className="flex flex-col gap-kit-8 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1">
                  <Field label="Network reference" value={typed[r.id] ?? ""} onChange={(v) => setTyped((t) => ({ ...t, [r.id]: v.slice(0, 64) }))} name={`ref-${r.id}`} autoComplete="off" placeholder="From the network's message" />
                </div>
                <Button tone="tonal" disabled={busy === r.id || !(typed[r.id] ?? "").trim()} onClick={() => void save(r)}>
                  {busy === r.id ? "Saving…" : "Save the reference"}
                </Button>
              </div>
            ) : null}
            {r.approved && notSent?.id === r.id ? (
              <div className="flex flex-col gap-kit-8" data-refund-not-sent={r.id}>
                <Field label="Why it was not sent" value={notSent.why} onChange={(v) => setNotSent({ id: r.id, why: v.slice(0, 300) })} name={`not-sent-${r.id}`} placeholder="The guest left before it was sent" />
                <div className="flex flex-col gap-kit-8 sm:flex-row">
                  <Button tone="tonal" disabled={busy === r.id || notSent.why.trim().length < 3} onClick={() => void takeOff(r)}>
                    {busy === r.id ? "Saving…" : "Take it off the list"}
                  </Button>
                  <Button tone="text" onClick={() => setNotSent(null)}>Keep it</Button>
                </div>
              </div>
            ) : r.approved ? (
              <Button tone="text" onClick={() => setNotSent({ id: r.id, why: "" })}>It was not sent</Button>
            ) : (
              <Text variant="sup" tone="amber">Waits for a manager first; then send it and type the reference.</Text>
            )}
            {said && said.id === r.id && said.tone === "red" ? <Banner tone="red" title={said.text} /> : null}
          </div>
        ))}
      </div>
    </Card>
  );
}
