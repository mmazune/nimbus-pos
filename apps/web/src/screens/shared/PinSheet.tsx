/**
 * T8 — "A supervisor's PIN is needed" (drawing Supervisor-PIN-Pad), for any T6 request for
 * approval: a till difference, a refund, a take-out above the limit. Any supervisor on shift types
 * their own PIN on this device; their name goes on the action with the asker's. "Send to Approvals
 * instead" leaves the request waiting where every supervisor sees it (and, after the climb, a
 * manager).
 *
 * The digits live only in this component's state, are drawn as dots and cleared after every try.
 * They go in one request body and nowhere else: not a URL, not a query key, not a log, not a toast.
 */
import { useEffect, useMemo, useState } from "react";

import { Button, PinDots, PinKeys, Sheet, Text, type SheetPlacement } from "@/components/kit";
import { useAuth } from "@/lib/auth/AuthProvider";

import { answerWithPin, PIN_TRIES_PER_REQUEST, pinRefusalWords, staleWords, type ApprovalRequest } from "./approval-requests";

export type PinFact = { label: string; value: string; tone?: "red" | "amber" | "green" };

type Props = {
  placement: SheetPlacement;
  requestId: string;
  /** "A supervisor’s PIN is needed" or "A manager’s PIN is needed". */
  title?: string;
  /** "Till difference · Joy M." — one short line. */
  summary?: string;
  facts: PinFact[];
  /** Who answers: shown in the sentence above the keypad. */
  who?: "supervisor" | "manager";
  pinLength?: number;
  onAnswered: (r: ApprovalRequest) => void;
  /** Leave it waiting in Approvals. */
  onLater: () => void;
};

function codeOf(e: unknown): { status: number; code: string | null } {
  const status = e && typeof e === "object" && "status" in e ? Number((e as { status: unknown }).status) : 0;
  const d = e && typeof e === "object" && "details" in e ? (e as { details?: unknown }).details : null;
  const code = d && typeof d === "object" && typeof (d as { code?: unknown }).code === "string" ? (d as { code: string }).code : null;
  return { status, code };
}

export function PinSheet({ placement, requestId, title, summary, facts, who = "supervisor", pinLength = 8, onAnswered, onLater }: Props) {
  const { accessToken, branchId, user } = useAuth();
  const ctx = useMemo(() => (accessToken && branchId ? { token: accessToken, branchId } : null), [accessToken, branchId]);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [refusals, setRefusals] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const asker = [user?.firstName, user?.lastName ? `${user.lastName.charAt(0)}.` : null].filter(Boolean).join(" ") || "the person who asked";

  const submit = async (typed: string, decision: "APPROVE" | "DECLINE") => {
    if (!ctx || busy) return;
    setBusy(true);
    try {
      const r = await answerWithPin(ctx, requestId, typed, decision);
      onAnswered(r);
    } catch (e) {
      const { status, code } = codeOf(e);
      const wrong = status === 401 || code === "PIN_NOT_RECOGNISED";
      const used = refusals + (wrong ? 1 : 0);
      if (wrong) setRefusals(used);
      if (status === 429 || code === "PIN_TRIES_USED" || status === 409) setLocked(true);
      setError(staleWords(e) ?? pinRefusalWords(code, status, Math.max(0, PIN_TRIES_PER_REQUEST - used)));
    } finally {
      setPin("");
      setBusy(false);
    }
  };

  // The PIN is sent as soon as it is whole (no extra tap), as an approval.
  useEffect(() => {
    if (pin.length === pinLength && !busy && !locked) void submit(pin, "APPROVE");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);

  // T14 (review round 1): on a phone the facts read as one line and the explanation goes, so the
  // whole keypad sits above the foot (its last row was under it).
  const phone = placement === "bottom";
  return (
    <Sheet
      placement={placement}
      title={title ?? (who === "manager" ? (phone ? "Manager’s PIN" : "A manager’s PIN is needed") : phone ? "Supervisor’s PIN" : "A supervisor’s PIN is needed")}
      summary={phone ? [summary, facts.map((f) => f.value).join(" · ")].filter(Boolean).join(" · ") : summary}
      onClose={onLater}
      footer={
        <>
          <Button tone="text" onClick={onLater}>
            {phone ? "Later, in Approvals" : "Send to Approvals instead"}
          </Button>
          <span className="flex-1" />
          <Button tone="filled" disabled={busy || locked || pin.length !== pinLength} onClick={() => void submit(pin, "APPROVE")}>
            {busy ? "Checking…" : "Approve"}
          </Button>

        </>
      }
    >
      <div className="grid grid-cols-1 gap-kit-16 sm:grid-cols-2 sm:gap-kit-24">
        {phone ? null : <div className="flex flex-col gap-kit-8">
          {/* T11: the facts sit in their own grey block, so the PIN pad is not alone on a white sheet. */}
          <div className="flex flex-col rounded-kit-control bg-kit-canvas px-kit-16 py-kit-8" data-pin-facts>
            {facts.map((f) => (
              <div key={f.label} className="flex min-h-kit-row-s items-center justify-between gap-kit-12">
                <Text variant="sup" tone="muted">{f.label}</Text>
                <Text variant="body" strong tone={f.tone ?? "text"}>{f.value}</Text>
              </div>
            ))}
          </div>
          <Text variant="sup" tone="muted">
            {who === "manager"
              ? `A manager types their own PIN here. Their name goes on it with ${asker}’s.`
              : `Any supervisor on shift types their own PIN here. Their name goes on it with ${asker}’s.`}
          </Text>
        </div>}
        <div className="flex flex-col gap-kit-12 pb-kit-8" data-pin-pad aria-live="polite">
          <PinDots length={pinLength} filled={error && !pin && !locked ? pinLength : pin.length} bad={Boolean(error) && !pin && !locked} />
          {error ? <Text variant="sup" tone="red" align="center">{error}</Text> : null}
          <PinKeys
            disabled={busy || locked}
            onDigit={(d) => {
              setError(null);
              setPin((p) => (p.length < pinLength ? p + d : p));
            }}
            onBack={() => setPin((p) => p.slice(0, -1))}
            onClear={() => setPin("")}
          />
        </div>
      </div>
    </Sheet>
  );
}
