/**
 * T8 phase 2 — the lock screen (drawings Lock-PIN, Lock-Wrong-PIN; phone sizes too).
 *
 * The terminal remembers only its branch and venue name. A person types their own PIN on the pad;
 * the PIN is drawn as dots, sent once to `POST /api/auth/quick-pin-login` and cleared. Where the
 * person works in shifts and none is started, they go to "Start my shift"; otherwise to their home.
 *
 * Differences from the drawing (T8 decisions 11–13): PINs here are 6 digits (frontline) or 8
 * (supervisor, manager), so the dots follow what is typed and a filled "Sign in" sends it (the
 * drawing's 4 dots send themselves). "N tries left, then a 5-minute wait" is left out: a wrong PIN
 * names nobody, so the server answers every wrong PIN the same and keeps no count per terminal.
 * "Her table 23 has 3 items not sent" is left out: lines not yet sent live on the device and leave
 * with the session when the screen locks.
 */
import { useRouter } from "next/router";
import { useEffect, useState } from "react";

import { Button, Card, PinDots, PinKeys, SlimHeader, Text } from "@/components/kit";
import { useStationTerminalLabel } from "@/components/pos-shell/station";
import { apiRequest } from "@/lib/api/client";
import { getStoredTokens } from "@/lib/auth/token-storage";
import { useAuth } from "@/lib/auth/AuthProvider";
import { landingFor, station, venueOf, worksInShifts } from "@/lib/auth/landing";

const MIN = 6;
const MAX = 8;

function clockWords(d: Date) {
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Kampala" }).format(d);
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Kampala" }).format(d).replace(",", "");
  const long = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Kampala" }).format(d).replace(",", "");
  return { time, day, long };
}

export function LockScreen() {
  const router = useRouter();
  const { loginWithPin, clearSession } = useAuth();
  const terminal = useStationTerminalLabel();
  const [branchId, setBranchId] = useState<string | null>(null);
  const [venue, setVenue] = useState<string | null>(null);
  const [lockedBy, setLockedBy] = useState<{ name: string; at: string } | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const [forgot, setForgot] = useState(false);

  useEffect(() => {
    setBranchId(station.branchId());
    setVenue(station.venueName());
    setLockedBy(station.lockedBy());
    const t = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(t);
  }, []);

  const c = clockWords(now);

  async function signIn() {
    if (!branchId || busy || pin.length < MIN) return;
    setBusy(true);
    setWrong(null);
    const typed = pin;
    setPin("");
    try {
      const me = await loginWithPin(branchId, typed);
      const home = landingFor(me);
      if (!home) {
        clearSession();
        setWrong("There is no screen for your role on this terminal. Ask a manager.");
        return;
      }
      station.remember(branchId, venueOf(me, branchId));
      station.setLockedBy(null);
      let next = home;
      if (worksInShifts(me)) {
        const tokenNow = getStoredTokens()?.accessToken ?? null;
        const shift = await apiRequest<{ id?: string } | null>("/api/shifts/active", { token: tokenNow, branchId }).catch(() => null);
        if (!shift?.id) next = "/shift/start";
      }
      window.location.replace(next);
    } catch (e) {
      const status = e && typeof e === "object" && "status" in e ? Number((e as { status: unknown }).status) : 0;
      setWrong(status === 401 ? "That PIN is not right. Type it again." : status === 403 ? "That PIN cannot sign in on this terminal." : "The terminal could not check the PIN. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const pad = (
    <Card padding="roomy" label="Type your PIN">
      <div className="flex flex-col gap-kit-16" data-lock-pad>
        <Text variant="h" as="h2" align="center">Type your PIN</Text>
        <PinDots length={Math.max(MIN, Math.min(MAX, pin.length))} filled={wrong && !pin ? Math.max(MIN, 0) : pin.length} bad={Boolean(wrong) && !pin} />
        <Text variant="sup" tone={wrong ? "red" : "muted"} align="center">
          {wrong ?? "Your PIN says who you are."}
        </Text>
        <PinKeys
          disabled={busy || !branchId}
          onDigit={(d) => {
            setWrong(null);
            setPin((p) => (p.length < MAX ? p + d : p));
          }}
          onBack={() => setPin((p) => p.slice(0, -1))}
          onClear={() => setPin("")}
        />
        <Button tone="filled" disabled={busy || pin.length < MIN || !branchId} onClick={() => void signIn()}>
          {busy ? "Checking…" : "Sign in"}
        </Button>
        {forgot ? (
          <Text variant="sup" tone="muted" align="center">
            A manager sends you a new setup code. You then set your own PIN; nobody else sees it.
          </Text>
        ) : (
          <span className="flex flex-col items-center justify-center gap-kit-4 sm:flex-row sm:gap-kit-8">
            <Button tone="text" onClick={() => setForgot(true)}>
              Forgot your PIN?
            </Button>
            <Button tone="text" onClick={() => void router.push("/pin/set")}>
              Set your own PIN
            </Button>
          </span>
        )}
      </div>
    </Card>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-kit-canvas font-kit" data-lock-screen>
      <SlimHeader title={venue ?? "Nimbus POS"} context={terminal} end={`${c.time} · ${c.day}`} />
      <main className="flex flex-1 flex-col items-center justify-center gap-kit-32 px-kit-16 py-kit-24 md:flex-row md:gap-kit-56">
        <section className="hidden w-kit-sheet-side flex-none flex-col gap-kit-16 md:flex">
          <div>
            <Text variant="sup" tone="muted">{c.long}</Text>
            <Text variant="big">{c.time}</Text>
          </div>
          {lockedBy ? (
            <Card padding="regular" label="Kept while locked">
              <Text variant="cap" tone="muted">Kept while locked</Text>
              <Text variant="body">{`${lockedBy.name} locked this screen at ${clockWords(new Date(lockedBy.at)).time}.`}</Text>
            </Card>
          ) : null}
          <Text variant="sup" tone="muted">The screen locks itself after 15 minutes with no taps.</Text>
        </section>
        <section className="w-full flex-none md:w-kit-pin-card">
          {branchId ? (
            pad
          ) : (
            <Card padding="roomy" label="This terminal is not set up">
              <div className="flex flex-col gap-kit-12">
                <Text variant="h" as="h2">This terminal is not set up</Text>
                <Text variant="body" tone="muted">A manager signs in once to tie it to the venue.</Text>
                <Button tone="filled" onClick={() => void router.push("/login")}>Set up this terminal</Button>
              </div>
            </Card>
          )}
        </section>
      </main>
    </div>
  );
}
