/**
 * T8 phase 2 — "Set your own PIN" (drawings PIN-Set-Own and PIN-Set-Own-Phone), on T6's setup
 * token: a manager's onboarding or reset answers a one-time `pinSetup.setupToken`; it reaches this
 * terminal in the link's fragment (`/pin/set#token=…`, never sent to a server log) or is typed here.
 * The person types their PIN twice; it goes once to `POST /api/auth/pin-setup` and nowhere else.
 * Nobody else sees it: the manager's screen never had it, and this screen draws only dots.
 *
 * The drawing says "four numbers"; here the length is the one the server gives for the person
 * (6 frontline, 8 supervisor and manager — T8 decision 5).
 */
import { useRouter } from "next/router";
import { useEffect, useState } from "react";

import { Button, Card, Field, Pill, PinDots, PinKeys, SlimHeader, Text } from "@/components/kit";
import { useStationTerminalLabel } from "@/components/pos-shell/station";
import { apiRequest } from "@/lib/api/client";
import { station } from "@/lib/auth/landing";

type Check = { firstName: string | null; displayName: string | null; pinLength: number; purpose: string; expiresAt: string };
type Step = "code" | "first" | "again" | "done";

function codeOf(e: unknown) {
  const status = e && typeof e === "object" && "status" in e ? Number((e as { status: unknown }).status) : 0;
  const d = e && typeof e === "object" && "details" in e ? (e as { details?: unknown }).details : null;
  return { status, code: d && typeof d === "object" && typeof (d as { code?: unknown }).code === "string" ? (d as { code: string }).code : null };
}

function refusal(code: string | null, status: number) {
  if (code === "PIN_TOO_SIMPLE") return "That PIN is too easy to guess. Do not use a run like 123456 or one number repeated.";
  if (code === "PIN_TAKEN") return "Choose a different PIN.";
  if (code === "PIN_MISMATCH") return "The two did not match. Start again.";
  if (code === "PIN_FORMAT") return "Use numbers only, the length shown.";
  if (status === 404) return "That setup code is not known. Ask a manager for a new one.";
  if (status === 409) return "That setup code has been used or has run out. Ask a manager for a new one.";
  return "The terminal could not set the PIN. Try again.";
}

export function SetPinScreen() {
  const router = useRouter();
  const terminal = useStationTerminalLabel();
  const [venue, setVenue] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("code");
  const [token, setToken] = useState("");
  const [check, setCheck] = useState<Check | null>(null);
  const [first, setFirst] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkToken(t: string) {
    if (!t.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const r = await apiRequest<Check>("/api/auth/pin-setup/check", { method: "POST", body: { setupToken: t.trim() } });
      setCheck(r);
      setStep("first");
    } catch (e) {
      const { code, status } = codeOf(e);
      setError(refusal(code, status));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    setVenue(station.venueName());
    const m = /(?:^|[#&])token=([^&]+)/.exec(window.location.hash);
    if (m) {
      const t = decodeURIComponent(m[1]);
      setToken(t);
      // The code leaves the address bar at once; it stays only in this screen's memory.
      window.history.replaceState(null, "", window.location.pathname);
      void checkToken(t);
    }
  }, []);

  const len = check?.pinLength ?? 6;
  const name = check?.displayName ?? check?.firstName ?? "";

  async function save(pinConfirm: string) {
    setBusy(true);
    setError(null);
    try {
      await apiRequest("/api/auth/pin-setup", { method: "POST", body: { setupToken: token.trim(), pin: first, pinConfirm } });
      setStep("done");
    } catch (e) {
      const { code, status } = codeOf(e);
      setError(refusal(code, status));
      if (code === "PIN_TOO_SIMPLE" || code === "PIN_TAKEN" || code === "PIN_MISMATCH" || code === "PIN_FORMAT") setStep("first");
    } finally {
      setFirst("");
      setAgain("");
      setBusy(false);
    }
  }

  const typing = step === "first" ? first : again;
  const setTyping = step === "first" ? setFirst : setAgain;
  useEffect(() => {
    if (step === "first" && first.length === len) {
      setStep("again");
    } else if (step === "again" && again.length === len && !busy) {
      if (again !== first) {
        setError("The two did not match. Start again.");
        setFirst("");
        setAgain("");
        setStep("first");
      } else void save(again);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first, again]);

  const stepRow = (n: number, words: string, state: "done" | "now" | "later") => (
    <div className="flex items-center justify-between gap-kit-12 py-kit-4">
      <Text variant="body" strong={state === "now"} tone={state === "later" ? "muted" : "text"}>{`${n}. ${words}`}</Text>
      {state === "done" ? <Pill tone="green">Done</Pill> : state === "now" ? <Pill tone="brand">Now</Pill> : null}
    </div>
  );
  const steps = (
    <div className="flex flex-col gap-kit-4" data-pin-steps>
      {stepRow(1, `Type ${len} numbers`, step === "first" ? "now" : "done")}
      {stepRow(2, "Type them again", step === "again" ? "now" : step === "done" ? "done" : "later")}
      <Text variant="sup" tone="muted">Nobody else sees your PIN, not even the manager. Do not use 123456 or your birthday.</Text>
    </div>
  );

  let body;
  if (step === "code") {
    body = (
      <Card padding="roomy" label="Set your own PIN">
        <div className="flex flex-col gap-kit-16" data-pin-code>
          <Text variant="h" as="h2">Set your own PIN</Text>
          <Text variant="body" tone="muted">Type the setup code a manager gave you. It works once; with it you choose your own PIN and nobody else sees it.</Text>
          <Field label="Setup code" value={token} onChange={setToken} name="setupCode" autoComplete="off" />
          {error ? <Text variant="sup" tone="red">{error}</Text> : null}
          <Button tone="filled" disabled={busy || !token.trim()} onClick={() => void checkToken(token)}>
            {busy ? "Checking…" : "Continue"}
          </Button>
          <Button tone="text" onClick={() => void router.replace("/lock")}>Back to the lock screen</Button>
        </div>
      </Card>
    );
  } else if (step === "done") {
    body = (
      <Card padding="roomy" label="Your PIN is set">
        <div className="flex flex-col gap-kit-16" data-pin-done>
          <Text variant="h" as="h2">Your PIN is set</Text>
          <Text variant="body" tone="muted">Sign in with it now. Only you know it.</Text>
          <Button tone="filled" onClick={() => void router.replace("/lock")}>Sign in</Button>
        </div>
      </Card>
    );
  } else {
    body = (
      <Card padding="roomy" label={step === "first" ? `Type ${len} numbers` : "Type the same again"}>
        <div className="flex flex-col gap-kit-16" data-pin-set={step}>
          <Text variant="h" as="h2" align="center">{step === "first" ? `Type ${len} numbers` : `Type the same ${len} again`}</Text>
          {/* The step list beside the card says this on a terminal; a phone has no list, so it says it here. */}
          <div className="md:hidden">
            <Text variant="sup" tone="muted" align="center">{`Step ${step === "first" ? 1 : 2} of 2 · nobody else sees your PIN`}</Text>
          </div>
          <PinDots length={len} filled={typing.length} />
          {error ? <Text variant="sup" tone="red" align="center">{error}</Text> : null}
          <PinKeys
            disabled={busy}
            onDigit={(d) => {
              setError(null);
              setTyping((p) => (p.length < len ? p + d : p));
            }}
            onBack={() => setTyping((p) => p.slice(0, -1))}
            onClear={() => setTyping("")}
          />
          <Button
            tone="text"
            onClick={() => {
              setFirst("");
              setAgain("");
              setError(null);
              setStep("first");
            }}
          >
            Start over
          </Button>
          <div className="flex justify-center md:hidden">
            <Button tone="text" onClick={() => void router.replace("/lock")}>Back to the lock screen</Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-kit-canvas font-kit" data-set-pin-screen>
      <SlimHeader title={venue ?? "Nimbus POS"} context={terminal} />
      <main className="flex flex-1 flex-col items-center justify-center gap-kit-32 px-kit-16 py-kit-24 md:flex-row md:gap-kit-56">
        <section className={["w-full flex-none flex-col gap-kit-16 md:w-kit-sheet-side", step === "code" ? "hidden" : "hidden md:flex"].join(" ")}>
          {step !== "code" ? (
            <>
              <div>
                {name ? <Text variant="sup" tone="muted">{`Welcome, ${name}`}</Text> : null}
                <Text variant="title" as="h2">Set your own PIN</Text>
              </div>
              <Card padding="regular" label="Steps">{steps}</Card>
            </>
          ) : null}
        </section>
        <section className="w-full flex-none md:w-kit-pin-card">{body}</section>
      </main>
    </div>
  );
}
