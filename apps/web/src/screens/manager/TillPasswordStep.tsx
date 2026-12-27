/**
 * J1 (T15 2b(c)): the till step where a person let in by a manager types their own password
 * (drawings reports/drawings/J1/Till-Password, -Phone and -Refused, drawn after PIN-Set-Own).
 *
 * The manager opens it on this till ("Open on this till" on an invitation, "Finish on this till"
 * after a reset) and hands the screen over. The password goes once to the API and nowhere else:
 * it is held only in this component's state while typed, never logged, stored or shown. No token
 * is read, held or shown: the API answers none (T15), and both routes take the record's id.
 *
 * Refusals before the hand-over: 403 TARGET_HOLDS_MORE_RIGHTS (the account will hold rights the
 * manager does not: the Owner opens it) and 409 NO_LIVE_RESET (start a reset first).
 */
import { useState, type ReactNode } from "react";

import { Banner, Button, Card, Field, Pill, SlimHeader, Text } from "@/components/kit";
import { ApiError, apiRequest } from "@/lib/api/client";
import { refusalCode, refusalSentence } from "@/lib/api/refusals";

export type TillPasswordTarget =
  | { kind: "invitation"; id: string; who: string; role: string; email: string; expiresAt: string | null; firstName?: string | null; lastName?: string | null }
  | { kind: "reset"; id: string; who: string; role: string; email: string | null; expiresAt: string | null };

type Props = {
  target: TillPasswordTarget;
  token: string;
  branchId: string;
  venue: string;
  openedBy: string;
  onClose: (saved: boolean) => void;
};

function until(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const t = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Kampala" }).format(d);
  const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Kampala" }).format(d);
  return `${t} on ${day}`;
}

export function TillPasswordStep({ target, token, branchId, venue, openedBy, onClose }: Props) {
  const [first, setFirst] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const runsOut = until(target.expiresAt);
  const firstName = target.who.split(" ")[0] ?? target.who;

  async function save() {
    if (busy) return;
    if (first.length < 8) return setError("Use 8 or more characters.");
    if (first !== again) return setError("The two did not match. Type them again.");
    setBusy(true);
    setError(null);
    try {
      if (target.kind === "invitation") {
        await apiRequest(`/api/onboarding/invitations/${encodeURIComponent(target.id)}/accept-on-till`, {
          method: "POST",
          token,
          branchId,
          body: { newPassword: first, ...(target.firstName ? { firstName: target.firstName } : {}), ...(target.lastName ? { lastName: target.lastName } : {}) },
        });
      } else {
        await apiRequest(`/api/hr/employees/${encodeURIComponent(target.id)}/credential-reset/complete-on-till`, {
          method: "POST",
          token,
          branchId,
          body: { newPassword: first },
        });
      }
      setFirst("");
      setAgain("");
      setDone(true);
    } catch (e) {
      setFirst("");
      setAgain("");
      const code = refusalCode(e);
      if (code === "TARGET_HOLDS_MORE_RIGHTS" || code === "NO_LIVE_RESET") setRefused(code);
      else if (e instanceof ApiError && e.status === 409) setError("This invitation was used, stopped or has run out. Nothing was saved.");
      else setError(refusalSentence(e) ?? "The password was not saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const header = <SlimHeader title={venue} context={`Opened by ${openedBy} · manager`} />;
  const frame = (body: ReactNode, side?: ReactNode) => (
    <div className="fixed inset-kit-0 z-20 flex flex-col overflow-y-auto bg-kit-canvas font-kit" data-till-password={target.kind} role="dialog" aria-modal="true" aria-label="Choose your password">
      {header}
      <main className="flex flex-1 flex-col items-center justify-center gap-kit-32 px-kit-16 py-kit-24 md:flex-row md:gap-kit-56">
        {side ? <section className="hidden w-full flex-none flex-col gap-kit-16 md:flex md:w-kit-sheet-side">{side}</section> : null}
        <section className="flex w-full flex-none flex-col gap-kit-16 md:w-kit-sheet-side">{body}</section>
      </main>
    </div>
  );

  if (refused) {
    const owner = refused === "TARGET_HOLDS_MORE_RIGHTS";
    return frame(
      <Card padding="roomy" label={owner ? "The Owner opens this one" : "Start a reset first"}>
        <div className="flex flex-col gap-kit-16" data-till-password-refused={refused}>
          <div><Pill tone="amber">Not opened</Pill></div>
          <Text variant="h" as="h2">{owner ? "The Owner opens this one" : "Start a reset first"}</Text>
          <Text variant="body">
            {owner
              ? `${target.who} will be ${target.role === "Accountant" ? "an accountant" : `a ${target.role.toLowerCase()}`}, with rights you do not hold. Only someone who holds every right ${firstName} will have can open the account on a till. Ask the Owner to open it here.`
              : `No password reset is waiting for ${target.who}. Start a reset on their page, then finish it on this till.`}
          </Text>
          <Text variant="sup" tone="muted">{runsOut && owner ? `Nothing was saved. The invitation still waits, until ${runsOut}.` : "Nothing was saved."}</Text>
          <Button tone="tonal" onClick={() => onClose(false)}>{target.kind === "invitation" ? "Back to invitations" : "Back to the person"}</Button>
        </div>
      </Card>,
    );
  }

  if (done) {
    return frame(
      <Card padding="roomy" label="Your password is saved">
        <div className="flex flex-col gap-kit-16" data-till-password-done>
          <Text variant="h" as="h2">Your password is saved</Text>
          <Text variant="body" tone="muted">{`${firstName} signs in with ${target.email ?? "their email"} and this password. Nobody else saw it.`}</Text>
          <Button tone="filled" onClick={() => onClose(true)}>Give the screen back</Button>
        </div>
      </Card>,
    );
  }

  const nowAgain = first.length >= 8;
  return frame(
    <Card padding="roomy" label="Your password">
      <div className="flex flex-col gap-kit-16">
        <div className="md:hidden">
          <Text variant="cap" tone="muted">{`Welcome, ${target.who}`}</Text>
          <Text variant="title" as="h2">Choose your password</Text>
          <Text variant="sup" tone="muted">Nobody else sees it, not even the manager. 8 or more characters.</Text>
        </div>
        <span className="hidden md:block"><Text variant="h" as="h2">Your password</Text></span>
        <Field label="Password" type="password" name="new-password" autoComplete="new-password" value={first} onChange={(v) => { setError(null); setFirst(v); }} />
        <Field label="Type it again" type="password" name="new-password-again" autoComplete="new-password" value={again} onChange={(v) => { setError(null); setAgain(v); }} />
        {error ? <Banner tone="red" title={error} /> : <Text variant="sup" tone="muted">{runsOut ? `Works once. ${target.kind === "invitation" ? "The invitation" : "The reset"} runs out at ${runsOut}.` : "Works once."}</Text>}
        <Button tone="filled" disabled={busy || !first || !again} onClick={() => void save()}>{busy ? "Saving…" : "Save my password"}</Button>
        <Button tone="text" onClick={() => onClose(false)}>Give the screen back</Button>
      </div>
    </Card>,
    <>
      <div>
        <Text variant="cap" tone="muted">{`Welcome, ${target.who}`}</Text>
        <Text variant="title" as="h2">Choose your password</Text>
      </div>
      <Card padding="roomy" label="Steps">
        <div className="flex flex-col gap-kit-4" data-till-password-steps>
          <div className="flex items-center justify-between gap-kit-12 py-kit-4">
            <Text variant="body" strong={!nowAgain}>1. Type it, 8 or more characters</Text>
            {nowAgain ? <Pill tone="green">Done</Pill> : <Pill tone="brand">Now</Pill>}
          </div>
          <div className="flex items-center justify-between gap-kit-12 py-kit-4">
            <Text variant="body" strong={nowAgain} tone={nowAgain ? "text" : "muted"}>2. Type it again</Text>
            {nowAgain ? <Pill tone="brand">Now</Pill> : null}
          </div>
        </div>
      </Card>
      <Text variant="sup" tone="muted">{`Nobody else sees your password, not even the manager. You sign in with ${target.email ?? "your email"} and this password.`}</Text>
    </>,
  );
}
