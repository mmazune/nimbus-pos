/**
 * T14 phases 2 and 5 — a request asked on a device (T6/T13 approval requests: a void after it was
 * sent, a discount, a till difference, a refund, a take-out) as one row of the Approvals list and
 * its panel (drawing Supervisor-Approvals: "Void 1 Chicken wings · Table 12 · bill becomes …",
 * Asked by, Reason, Was it made?, Decline / Approve the void).
 *
 * Answered with Approve or Decline from here (POST /decide). A request whose bill or line changed
 * after it was asked answers 409 REQUEST_STALE: the panel says so in words. A request that has
 * climbed shows that a manager is asked too.
 */
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Banner, Button, Text } from "@/components/kit";
import type { OperationalIconName } from "@/components/pos-shell/role-icons";

import { groupCents, toCents } from "../floor/floor-model";
import { VOID_REASON_WORD } from "../order/parts/VoidSheet";
import { decideApprovalRequest, getApprovalRequest, personShort, staleWords, type ApprovalRequest } from "../shared/approval-requests";
import { decideRefusal } from "./RequestsCard";

type Ctx = { token: string; branchId: string };

export const REQUEST_WORD: Record<string, string> = {
  TILL_VARIANCE: "Till difference",
  REFUND: "Refund",
  STOCK_TAKE_OUT: "Take out of stock",
  WASTE: "Take out of stock",
  COUNT_NOTE: "Count difference",
  VOID_LINE: "Void",
  DISCOUNT: "Discount",
};

export const REQUEST_ICON: Record<string, OperationalIconName> = {
  VOID_LINE: "soldOut",
  DISCOUNT: "revenue",
  REFUND: "revenue",
  TILL_VARIANCE: "cashierTill",
};

function ugx(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  return `UGX ${groupCents(toCents(String(v).replace("-", "")))}`;
}

function hhmm(iso?: string | null) {
  return iso ? new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" }) : "";
}

function waited(sec: number | null | undefined) {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return "";
  const m = Math.floor(sec / 60);
  return m < 1 ? "just now" : `${m} min`;
}

/** The bill the request is on: "bill 0412" from the server's summary ("… on ORD-…0412"). */
function billOf(r: ApprovalRequest): string | null {
  const m = /on (?:ORD-)?([A-Z0-9-]+)$/.exec(r.summary ?? "");
  return m ? `bill ${m[1].replace(/^.*-(\d+)$/, "$1")}` : null;
}

export function describeRequest(r: ApprovalRequest): { title: string; line: string; heading: string } {
  const p = (r.payload ?? {}) as Record<string, unknown>;
  const kind = REQUEST_WORD[r.kind] ?? "Request";
  const who = personShort(r.requestedBy);
  if (r.kind === "VOID_LINE") {
    const what = `${p.quantity ?? 1} ${String(p.item ?? "item")}`;
    return { title: [kind, billOf(r)].filter(Boolean).join(" · "), line: [what, ugx(p.value), who].filter(Boolean).join(" · "), heading: `Void ${what}` };
  }
  if (r.kind === "DISCOUNT") {
    const how = p.type === "PERCENTAGE" ? `${Number(p.value)}%` : ugx(p.value);
    return { title: [kind, billOf(r)].filter(Boolean).join(" · "), line: [how, ugx(p.amount ?? r.amount), who].filter(Boolean).join(" · "), heading: `${ugx(p.amount ?? r.amount) ?? how} off ${billOf(r) ?? "the bill"}` };
  }
  const amount = ugx(r.amount);
  return { title: kind, line: [amount, who].filter(Boolean).join(" · ") || (r.summary ?? ""), heading: [kind, amount].filter(Boolean).join(" · ") };
}

export function requestSince(r: ApprovalRequest) {
  return waited(r.waitingSeconds);
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-h-kit-row-s items-center justify-between gap-kit-12 shadow-kit-line-top first:shadow-none">
      <Text variant="sup" tone="muted">{label}</Text>
      <Text variant="body" strong align="end">{value}</Text>
    </div>
  );
}

export function RequestPanel({ ctx, request: r, mine, onDecided }: { ctx: Ctx; request: ApprovalRequest; mine: boolean; onDecided: (words: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // T14 (review round 2): a stale request is cancelled by the server; nothing is left to answer.
  const [over, setOver] = useState(false);
  const d = describeRequest(r);
  const p = (r.payload ?? {}) as Record<string, unknown>;
  const kind = REQUEST_WORD[r.kind] ?? "Request";
  // The waiting list carries no asker; the request itself does (review round 1: "Asked by 00:10").
  const one = useQuery({ queryKey: ["approval-request", r.id], queryFn: () => getApprovalRequest(ctx, r.id), enabled: !personShort(r.requestedBy), staleTime: 60_000 });
  const asker = personShort(r.requestedBy) ?? personShort(one.data?.requestedBy);
  const facts: Array<[string, string]> = [];
  facts.push(["Asked by", [asker, hhmm(r.requestedAt)].filter(Boolean).join(" · ") || "—"]);
  if (r.kind === "VOID_LINE") {
    facts.push(["Value", ugx(p.value) ?? "—"]);
    facts.push(["Reason", VOID_REASON_WORD[String(p.reason)] ?? "Something else"]);
    if (p.note) facts.push(["Note", String(p.note)]);
    facts.push(["Was it made?", p.wasMade ? "Yes, it is waste" : "No, back to stock"]);
  } else if (r.kind === "DISCOUNT") {
    facts.push(["Discount", p.type === "PERCENTAGE" ? `${Number(p.value)}%` : ugx(p.value) ?? "—"]);
    facts.push(["Off the bill", ugx(p.amount ?? r.amount) ?? "—"]);
    if (p.subtotal) facts.push(["Bill before", ugx(p.subtotal) ?? "—"]);
    if (p.reason) facts.push(["Reason", String(p.reason)]);
  } else if (r.summary) {
    facts.push(["What", r.summary]);
  }
  facts.push(["Asked of", (r.askedOf ?? ["Supervisor"]).join(" and ")]);

  const answer = async (decision: "APPROVE" | "DECLINE") => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      await decideApprovalRequest(ctx, r.id, decision);
      onDecided(`${kind} ${decision === "APPROVE" ? "approved" : "declined"}.`);
    } catch (e) {
      const status = e && typeof e === "object" && "status" in e ? Number((e as { status: unknown }).status) : 0;
      const code = e && typeof e === "object" && "details" in e ? ((e as { details?: { code?: string } }).details?.code ?? null) : null;
      const stale = staleWords(e);
      setOver(Boolean(stale));
      setFailure(stale ?? decideRefusal(code, status));
    } finally {
      setBusy(false);
    }
  };

  const approveWord = r.kind === "VOID_LINE" ? "Approve the void" : r.kind === "DISCOUNT" ? "Approve the discount" : r.kind === "TILL_VARIANCE" ? "Approve the difference" : r.kind === "REFUND" ? "Approve the refund" : "Approve";
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-kit-12" data-approval={`request:${r.id}`} data-approval-request-panel={r.kind}>
      <div className="min-w-0">
        <Text variant="h" as="h2">{d.heading}</Text>
        <Text variant="sup" tone="muted">{[d.title, requestSince(r) ? `waiting ${requestSince(r)}` : null].filter(Boolean).join(" · ")}</Text>
      </div>
      {/* T14 (review round 1): the facts scroll inside the panel; the answer stays at its foot. */}
      <div className="flex min-h-0 flex-1 flex-col gap-kit-12 overflow-y-auto">
        {failure ? (over ? <Banner tone="amber" title="Out of date: nothing was changed" detail={failure} /> : <Banner tone="red" title={failure} />) : null}
        <div className="flex flex-col">
          {facts.map(([l, v]) => (
            <Fact key={l} label={l} value={v} />
          ))}
        </div>
        {over ? null : <Text variant="sup" tone="muted">Or type your PIN on the waiter&apos;s terminal.</Text>}
      </div>
      {over ? null : mine ? (
        <Text variant="sup" tone="muted">You asked. Another person answers it.</Text>
      ) : (
        // The answer stays in view (the review's Blocker of round 1); the probe holds it to the screen.
        <div className="flex flex-none flex-col gap-kit-12" data-keep-in-view>
          <div className="flex justify-center">
            <Button tone="danger" disabled={busy} onClick={() => void answer("DECLINE")}>
              Decline
            </Button>
          </div>
          <Button tone="filled" disabled={busy} onClick={() => void answer("APPROVE")}>
            {busy ? "Answering…" : approveWord}
          </Button>
        </div>
      )}
    </div>
  );
}
