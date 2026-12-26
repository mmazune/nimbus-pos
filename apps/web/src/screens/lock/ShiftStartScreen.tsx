/**
 * T8 phase 2 — "Start my shift" (drawings Shift-Start, Shift-Start-Phone), straight after the PIN
 * when the person works in shifts and none is open. "Start my shift" is `POST /api/shifts/open`;
 * "Only look for now" goes home without one, where the Floor says the shift has not started.
 *
 * Left out (T8 decision 14): the roster lines "Shift on the roster 17:00 to 23:00" and "Area" — the
 * venue holds no roster and no route lets a frontline person read their own roster row yet.
 */
import { useEffect, useMemo, useState } from "react";

import { Button, Card, SlimHeader, Text } from "@/components/kit";
import { useStationTerminalLabel } from "@/components/pos-shell/station";
import { apiRequest } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/AuthProvider";
import { landingFor, roleWord, station, venueOf } from "@/lib/auth/landing";

function greeting(d: Date) {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Kampala" }).format(d));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
function hhmm(d: Date) {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Kampala" }).format(d);
}

export function ShiftStartScreen() {
  const { user, accessToken, branchId, isLoading, isAuthenticated } = useAuth();
  const terminal = useStationTerminalLabel();
  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ctx = useMemo(() => (accessToken && branchId ? { token: accessToken, branchId } : null), [accessToken, branchId]);
  const home = user ? landingFor(user) ?? "/" : "/";
  const name = [user?.firstName, user?.lastName ? `${user.lastName.charAt(0)}.` : null].filter(Boolean).join(" ") || user?.displayName || "";
  const venue = venueOf(user, branchId) ?? station.venueName() ?? "";

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    if (!isLoading && !isAuthenticated) window.location.replace("/lock");
  }, [isAuthenticated, isLoading]);

  async function start() {
    if (!ctx || busy) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest("/api/shifts/open", { ...ctx, method: "POST", body: {} });
      window.location.replace(home);
    } catch (e) {
      const status = e && typeof e === "object" && "status" in e ? Number((e as { status: unknown }).status) : 0;
      if (status === 409) window.location.replace(home); // already started on another terminal
      else setError("The shift did not start. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-kit-canvas font-kit" data-shift-start>
      <SlimHeader title="Start of shift" context={terminal} end={[name, roleWord(user)].filter(Boolean).join(" · ")} />
      <main className="flex flex-1 items-center justify-center px-kit-16 py-kit-24">
        <section className="w-full md:w-kit-sheet-side">
          <Card padding="roomy" label="Start my shift">
            <div className="flex flex-col gap-kit-16">
              <div className="flex items-center gap-kit-12">
                <span className="flex h-kit-avatar w-kit-avatar flex-none items-center justify-center rounded-kit-full bg-kit-tonal text-kit-initials text-kit-primary" aria-hidden="true">
                  {name.split(" ").map((w) => w.charAt(0)).join("").slice(0, 2)}
                </span>
                <div className="flex min-w-kit-0 flex-col">
                  <Text variant="sup" tone="muted">{greeting(now)}</Text>
                  <Text variant="h" as="h2">{name}</Text>
                  <Text variant="sup" tone="muted">{[roleWord(user), venue].filter(Boolean).join(" · ")}</Text>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-kit-line pt-kit-12">
                <Text variant="sup" tone="muted">Now</Text>
                <Text variant="body" strong>{hhmm(now)}</Text>
              </div>
              <Text variant="sup" tone="muted">You can look at the floor before you start. Taking orders needs a started shift.</Text>
              {error ? <Text variant="sup" tone="red">{error}</Text> : null}
              <Button tone="filled" disabled={busy || !ctx} onClick={() => void start()}>
                {busy ? "Starting…" : "Start my shift"}
              </Button>
              <Button tone="text" onClick={() => window.location.replace(home)}>
                Only look for now
              </Button>
            </div>
          </Card>
        </section>
      </main>
    </div>
  );
}
