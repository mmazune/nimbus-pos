/**
 * T8 phase 6 — Team (drawings Supervisor-Team, Supervisor-Team-Phone): each waiter with the tables
 * they hold now and what they sold today; tap a person to see their tables, pick the ones to move,
 * pick who takes them, and move them (T2's transfer-server for each bill, as Change waiter does).
 *
 * T14 phase 2: "On now" and "on since 16:02" come from T13's GET /api/shifts/on-now; tables move
 * only to someone on shift. "Later today" and "Off" are still left out (there is no rota: T14
 * report). Without pos:shift:read the screen falls back to who holds tables. "Sold today" adds the bills
 * each person opened today among the newest 200 of the branch (the order list has no date filter),
 * and says so when the list was cut.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { Banner, Button, Card, OptionTile, Row, RowGroup, Segmented, Text } from "@/components/kit";
import { useTouchHeader } from "@/components/pos-shell/TouchShell";
import { apiRequest } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/AuthProvider";

import { useWide } from "../floor/useWide";
import { changeWaiter, listStaff } from "../order/data/order";
import { formatMoney, toMinor } from "../order/data/money";
import { useBusinessDay } from "../shared/useBusinessDay";
import { errorWords } from "../shared/words";

type Ord = { id: string; status: string; userId: string | null; tableId: string | null; table?: { label?: string | null } | null; total?: string | number | null; createdAt?: string | null };

type OnNow = { shiftId: string; userId: string; name: string | null; roles: string[]; jobRoles: string[]; since: string };

function roleWord(p: OnNow) {
  const raw = p.jobRoles[0] ?? p.roles[0] ?? "";
  const w = raw.replace(/_/g, " ").toLowerCase();
  return w ? w.charAt(0).toUpperCase() + w.slice(1) : "On shift";
}

function hhmm(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" });
}

export function TeamScreen() {
  const { accessToken, branchId } = useAuth();
  const qc = useQueryClient();
  const wide = useWide();
  const bday = useBusinessDay();
  const ctx = useMemo(() => (accessToken && branchId ? { token: accessToken, branchId } : null), [accessToken, branchId]);
  const [view, setView] = useState<"tables" | "everyone">("tables");
  const [person, setPerson] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [to, setTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  // T14 phase 2: who is on shift now (T13's GET /api/shifts/on-now). A person without
  // pos:shift:read gets 403: the screen falls back to who holds tables, as before.
  const onNowQ = useQuery({
    queryKey: ["supervisor", "team", "on-now", branchId],
    enabled: Boolean(ctx),
    refetchInterval: 20_000,
    retry: false,
    queryFn: () => apiRequest<{ data: OnNow[]; total: number; at: string }>("/api/shifts/on-now", ctx!),
  });
  const onNow = onNowQ.data?.data ?? null;
  const q = useQuery({
    queryKey: ["supervisor", "team", branchId],
    enabled: Boolean(ctx),
    refetchInterval: 20_000,
    queryFn: async () => {
      const [open, recent, staff] = await Promise.all([
        apiRequest<{ data: Ord[] }>("/api/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200", ctx!),
        apiRequest<{ data: Ord[]; total?: number }>("/api/pos/orders?status=CLOSED&pageSize=200", ctx!),
        listStaff(ctx!).catch(() => []),
      ]);
      return { open: open.data ?? [], closed: recent.data ?? [], cut: (recent.total ?? 0) > (recent.data?.length ?? 0), staff };
    },
  });
  const d = q.data;
  const people = useMemo(() => {
    if (!d) return [];
    const today = bday.startMs;
    const by = new Map<string, { userId: string; name: string; tables: Ord[]; soldMinor: number }>();
    const nameOf = (id: string) => d.staff.find((s) => s.userId === id)?.name ?? "A colleague";
    for (const o of d.open) {
      if (!o.userId) continue;
      const p = by.get(o.userId) ?? { userId: o.userId, name: nameOf(o.userId), tables: [], soldMinor: 0 };
      if (o.tableId) p.tables.push(o);
      by.set(o.userId, p);
    }
    for (const o of d.closed) {
      if (!o.userId || !o.createdAt || new Date(o.createdAt).getTime() < today) continue;
      const p = by.get(o.userId) ?? { userId: o.userId, name: nameOf(o.userId), tables: [], soldMinor: 0 };
      p.soldMinor += toMinor(o.total) ?? 0;
      by.set(o.userId, p);
    }
    for (const s of d.staff) if (!by.has(s.userId)) by.set(s.userId, { userId: s.userId, name: s.name, tables: [], soldMinor: 0 });
    return [...by.values()].sort((a, b) => b.tables.length - a.tables.length || a.name.localeCompare(b.name));
  }, [d, bday.startMs]);
  const holding = people.filter((p) => p.tables.length > 0);
  const shiftOf = (userId: string) => onNow?.find((s) => s.userId === userId) ?? null;
  // On now: everyone with an open shift (and anyone holding a table without one, so no table is hidden).
  const onShift = onNow ? people.filter((p) => shiftOf(p.userId) || p.tables.length > 0) : [];
  const [viewPicked, setViewPicked] = useState(false);
  const shownView = onNow && !viewPicked && view === "tables" ? "now" : view;
  const shown = shownView === "now" ? onShift : shownView === "tables" ? holding : people;
  const chosen = people.find((p) => p.userId === person) ?? null;
  // Tables go to someone on shift when the shift list is known; otherwise to anyone on the staff list.
  const targets = people.filter((p) => p.userId !== chosen?.userId && (onNow ? Boolean(shiftOf(p.userId)) : p.tables.length > 0 || d?.staff.some((s) => s.userId === p.userId)));

  useTouchHeader({
    title: "Team",
    summary: onNow ? `On shift now · ${onNow.length === 1 ? "1 person" : `${onNow.length} people`}` : d ? `${holding.length === 1 ? "1 person holds" : `${holding.length} people hold`} tables` : undefined,
    asAt: q.dataUpdatedAt || undefined,
  });

  async function move() {
    if (!ctx || !chosen || !to || picked.length === 0) return;
    setBusy(true);
    setFailure(null);
    try {
      for (const id of picked) await changeWaiter(ctx, id, to);
      const toName = people.find((p) => p.userId === to)?.name ?? "them";
      setNotice(`${picked.length === 1 ? "1 table" : `${picked.length} tables`} moved to ${toName}. Sales already sent stay counted for ${chosen.name}.`);
      setPicked([]);
      setTo(null);
      await qc.invalidateQueries({ queryKey: ["supervisor", "team"] });
    } catch (e) {
      setFailure(errorWords(e, "The tables were not moved. Try again."));
    } finally {
      setBusy(false);
    }
  }

  const list = (
    <Card padding="regular" label="Team">
      <div className="flex flex-col gap-kit-8">
        <Segmented
          label="Who"
          options={[
            ...(onNow ? [{ key: "now", label: `On now · ${onNow.length}` }] : []),
            // T14: three segments fit a phone: the short words there (the third was cut at 390).
            { key: "tables", label: wide.phone ? `Tables · ${holding.length}` : `Holding tables · ${holding.length}` },
            { key: "everyone", label: wide.phone ? "All" : "Everyone" },
          ]}
          value={shownView}
          onChange={(k) => {
            setViewPicked(k !== "now");
            setView(k === "now" ? "tables" : (k as "tables" | "everyone"));
          }}
        />
        {!d ? <Text variant="body" tone="muted">Reading the team…</Text> : shown.length === 0 ? <Text variant="body" tone="muted">{shownView === "now" ? "Nobody has started a shift yet." : "Nobody holds a table now."}</Text> : null}
        <RowGroup>
          {shown.map((p) => (
            <Row
              key={p.userId}
              initials={p.name.split(" ").map((w) => w.charAt(0)).join("").slice(0, 2)}
              title={p.name}
              line={`${shiftOf(p.userId) ? `${roleWord(shiftOf(p.userId) as OnNow)} · on since ${hhmm((shiftOf(p.userId) as OnNow).since)} · ` : ""}${p.tables.length === 1 ? "1 table" : `${p.tables.length} tables`} open · sold ${formatMoney(p.soldMinor).replace(" ", "\u00a0")} today`}
              current={p.userId === person}
              chevron
              onClick={() => { setPerson(p.userId); setPicked([]); setTo(null); setNotice(null); }}
            />
          ))}
        </RowGroup>
        {d?.cut ? <Text variant="sup" tone="muted">Sold today counts the newest 200 paid bills.</Text> : null}
      </div>
    </Card>
  );

  const panel = chosen ? (
    <div className="flex flex-col gap-kit-12" data-team-person={chosen.name}>
      <div className="sticky top-kit-0 flex flex-col bg-kit-card pb-kit-4">
        <Text variant="h" as="h2">{chosen.name}</Text>
        <Text variant="sup" tone="muted">{`${chosen.tables.length === 1 ? "1 table" : `${chosen.tables.length} tables`} open`}</Text>
      </div>
      {chosen.tables.length ? (
        <>
          <Text variant="sup" strong>{`Tables to move · ${picked.length} picked`}</Text>
          <div className="grid grid-cols-2 gap-kit-8" data-team-tables>
            {chosen.tables.map((o) => (
              <OptionTile key={o.id} pick label={o.table?.label ?? "Table"} second={formatMoney(toMinor(o.total) ?? 0)} current={picked.includes(o.id)} onClick={() => setPicked((p) => (p.includes(o.id) ? p.filter((x) => x !== o.id) : [...p, o.id]))} />
            ))}
          </div>
          <Text variant="sup" strong>To</Text>
          <div className="grid grid-cols-3 gap-kit-8" data-team-to>
            {targets.map((p) => (
              <OptionTile key={p.userId} label={p.name} current={to === p.userId} onClick={() => setTo(p.userId)} />
            ))}
          </div>
          <Text variant="sup" tone="muted">Both waiters see the change. Sales already sent stay counted for the first waiter.</Text>
          {failure ? <Text variant="sup" tone="red">{failure}</Text> : null}
          {/* The one filled button stays in view at the foot of the panel. */}
          <div className="sticky bottom-kit-0 flex bg-kit-card pb-kit-4 pt-kit-8" data-team-foot data-keep-in-view>
            <Button tone="filled" fill disabled={busy || !to || picked.length === 0} onClick={() => void move()}>
              {busy ? "Moving…" : to && picked.length ? `Move ${picked.length === 1 ? "1 table" : `${picked.length} tables`} to ${people.find((p) => p.userId === to)?.name}` : "Pick tables and a person"}
            </Button>
          </div>
        </>
      ) : (
        <Text variant="body" tone="muted">No tables open.</Text>
      )}
    </div>
  ) : (
    <Text variant="body" tone="muted">Tap a person to see their tables.</Text>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-kit-14 px-kit-16 pb-kit-16 pt-kit-14 sm:px-kit-32 sm:pt-kit-16" data-supervisor-team>
      {notice ? <Banner tone="green" title={notice} /> : null}
      {wide.phone ? (
        chosen ? (
          <>
            <Button tone="text" onClick={() => setPerson(null)}>Back to the team</Button>
            <Card padding="regular" label={chosen.name}>{panel}</Card>
          </>
        ) : (
          list
        )
      ) : (
        <div className="flex min-h-0 gap-kit-20">
          <div className="min-h-0 min-w-kit-0 flex-1 overflow-y-auto">{list}</div>
          <aside className="w-kit-sheet-wide-gap flex-none overflow-y-auto">
            <Card padding="roomy" label="The person">{panel}</Card>
          </aside>
        </div>
      )}
    </div>
  );
}
