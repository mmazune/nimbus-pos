import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/router";
import { useMemo, useRef, useState } from "react";

import { Banner, Button, Card, Row, RowGroup, Segmented, Sheet, Text } from "@/components/kit";
import { SheetLayer, TextInput } from "@/components/kit/laptop";
import { apiRequest, shouldRetryApiRequest } from "@/lib/api/client";
import { BO, boError, useBoQuery, useBoWrite } from "@/lib/backoffice/api";
import { figure, toCents } from "@/lib/backoffice/money";
import { useStaffNames } from "@/lib/backoffice/people";
import { word, type ReportAnswer } from "@/lib/backoffice/reports";
import { useBackOffice } from "@/lib/backoffice/session";
import { clock } from "@/lib/backoffice/time";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Empty, Failed, Section, Skeleton } from "@/screens/backoffice/parts";

type LooseEnd = { kind: string; subjectType: string; subjectId: string; summary: string; waysOut: string[] };
type DayStatus = { day: string; window: { start: string; end: string }; closed: boolean; closedAt: string | null; looseEnds: LooseEnd[]; canClose: boolean };
type OrderItem = { id: string; quantity: number; price: string; subtotal: string; sentAt: string | null; voidedAt: string | null; menuItem?: { name?: string } | null; name?: string };
type Order = { id: string; orderNumber: string; tableId: string | null; userId: string | null; total: string; createdAt: string; items?: OrderItem[] };
type Till = { id: string; tillCode: string; openedAt: string; userId?: string | null; openedById?: string | null; operatorId?: string | null };
type FloorState = { tables: Array<{ tableId: string; label: string; isTab: boolean }> };
type Settings = { businessDayEndsHour?: number | null };

type Way = "pay" | "carry" | "walk" | "send" | "remove" | "count" | "answer" | "reference" | "method" | "receive" | "not-arrived";
type SheetState = { end: LooseEnd; way: Way } | { end: LooseEnd; way: "choose" };

const WAYS: Record<string, Way[]> = {
  OPEN_TABLE: ["pay", "carry", "walk"],
  UNSENT_LINE: ["send", "remove"],
  TILL_NOT_COUNTED: ["count"],
  PAYMENT_PENDING: ["reference", "method"],
  REQUEST_ON_ITS_WAY: ["receive", "not-arrived"],
};
const WAY_WORD: Record<Way, string> = {
  pay: "Take payment",
  carry: "Carry to tomorrow",
  walk: "Walk-out",
  send: "Send it",
  remove: "Remove it",
  count: "Count and close",
  answer: "Answer the request",
  reference: "Enter the reference",
  method: "Change the method",
  receive: "Receive it",
  "not-arrived": "Mark not arrived",
};
const KIND_HEAD: Record<string, string> = {
  OPEN_TABLE: "Open tables",
  UNSENT_LINE: "Lines never sent",
  TILL_NOT_COUNTED: "Tills",
  PAYMENT_PENDING: "Payments pending",
  REQUEST_ON_ITS_WAY: "Store requests on their way",
};
const ORDER_OF: Record<string, number> = { OPEN_TABLE: 0, UNSENT_LINE: 1, TILL_NOT_COUNTED: 2, PAYMENT_PENDING: 3, REQUEST_ON_ITS_WAY: 4 };

/**
 * Close the day (drawings Day-Close, Day-Close-Phone; 02-life-cycles section 11): every loose end
 * of the business day with the way out of each, Close refused while any is left, then the day
 * report. The business day ends at the venue's hour (Settings), not at midnight.
 */
export function DayCloseScreen() {
  const router = useRouter();
  const s = useBackOffice();
  const qc = useQueryClient();
  const status = useBoQuery<DayStatus>(["day-close"], "/api/day-close", { refetchMs: 30_000 });
  const settings = useBoQuery<Settings>(["settings"], "/api/settings");
  const floor = useBoQuery<FloorState>(["floor", "state"], "/api/floor/state");
  const staff = useStaffNames();
  const write = useBoWrite([["day-close"], ["report"], ["floor"]]);
  const [sheet, setSheet] = useState<SheetState | null>(null);
  // J1 (rule 26, D36): the sheet open now, read when a write finishes, so a finished write closes
  // only its own sheet, never one the manager opened for the next loose end while it ran.
  const sheetNow = useRef<SheetState | null>(null);
  sheetNow.current = sheet;
  const [said, setSaid] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  const [text, setText] = useState("");
  const [method, setMethod] = useState("CASH");
  const [closing, setClosing] = useState(false);
  const day = status.data?.day;
  const today = useBoQuery<ReportAnswer>(["report", "day", day, day, "{}"], day ? `/api/report-book/day?from=${day}&to=${day}` : null);

  // Each loose end's subject, read once: the orders (and the order an unsent line belongs to), the tills.
  const ends = useMemo(() => {
    const list = status.data?.looseEnds ?? [];
    let lastOrder: string | null = null;
    const withOrder = list.map((e) => {
      if (e.kind === "OPEN_TABLE") lastOrder = e.subjectId;
      return { ...e, orderId: e.kind === "OPEN_TABLE" ? e.subjectId : e.kind === "UNSENT_LINE" ? lastOrder : null };
    });
    return withOrder.sort((a, b) => (ORDER_OF[a.kind] ?? 9) - (ORDER_OF[b.kind] ?? 9));
  }, [status.data]);
  const orderIds = [...new Set(ends.map((e) => e.orderId).filter((x): x is string => Boolean(x)))].slice(0, 30);
  const tillIds = ends.filter((e) => e.kind === "TILL_NOT_COUNTED").map((e) => e.subjectId);
  const orders = useQueries({
    queries: orderIds.map((id) => ({
      queryKey: [BO, s.branchId, "pos-order", id],
      enabled: Boolean(s.token && s.branchId),
      queryFn: ({ signal }: { signal: AbortSignal }) => apiRequest<Order>(`/api/pos/orders/${id}`, { token: s.token, branchId: s.branchId, signal }),
      retry: shouldRetryApiRequest,
      staleTime: 10_000,
    })),
  });
  const tills = useQueries({
    queries: tillIds.map((id) => ({
      queryKey: [BO, s.branchId, "till", id],
      enabled: Boolean(s.token && s.branchId),
      queryFn: ({ signal }: { signal: AbortSignal }) => apiRequest<Till>(`/api/tills/${id}`, { token: s.token, branchId: s.branchId, signal }),
      retry: shouldRetryApiRequest,
      staleTime: 10_000,
    })),
  });
  const orderOf = (id: string | null | undefined) => (id ? orders[orderIds.indexOf(id)]?.data : undefined);
  const tillOf = (id: string) => tills[tillIds.indexOf(id)]?.data;
  const tableOf = (o?: Order) => (o?.tableId ? floor.data?.tables.find((t) => t.tableId === o.tableId) : undefined);

  function describe(e: (typeof ends)[number]): { title: string; line: string; ways: Way[] } {
    const o = orderOf(e.orderId);
    const t = tableOf(o);
    const place = t ? `${t.isTab ? "Tab" : "Table"} ${t.label}` : /^Table (\S+)/.exec(e.summary)?.[0] ?? "A takeaway";
    switch (e.kind) {
      case "OPEN_TABLE": {
        const last = (o?.items ?? []).map((i) => i.sentAt).filter(Boolean).sort().pop() ?? o?.createdAt;
        return { title: `${place} still open`, line: o ? `${staff.name(o.userId)} · UGX ${figure(toCents(o.total))}${last ? ` · last order ${clock(last)}` : ""}` : "Reading the bill…", ways: WAYS.OPEN_TABLE };
      }
      case "UNSENT_LINE": {
        const line = o?.items?.find((i) => i.id === e.subjectId);
        const name = line?.menuItem?.name ?? line?.name ?? "A line";
        return { title: `${place} has a line never sent`, line: line ? `${staff.name(o?.userId)} · ${name} · UGX ${figure(toCents(line.subtotal))}` : "Reading the line…", ways: e.orderId ? WAYS.UNSENT_LINE : [] };
      }
      case "TILL_NOT_COUNTED": {
        const till = tillOf(e.subjectId);
        const signing = /signed/.test(e.summary);
        const who = till?.userId ?? till?.openedById ?? till?.operatorId;
        return {
          title: `${till ? `Till ${till.tillCode.replace(/^TILL-/, "")}` : "A till"} ${signing ? "waits for its difference to be signed" : "not counted"}`,
          line: till ? `Opened ${clock(till.openedAt)}${who ? ` by ${staff.name(who)}` : ""}` : "Reading the till…",
          ways: signing ? ["answer"] : WAYS.TILL_NOT_COUNTED,
        };
      }
      case "PAYMENT_PENDING": {
        if (e.subjectType !== "Payment") return { title: "A mobile-money request still waiting", line: "Cancel it or take the payment another way, at the till", ways: [] };
        const m = /A (\S+) payment of (\d+)/.exec(e.summary);
        return { title: `${m ? word("method", m[1]) : "A payment"} pending`, line: m ? `UGX ${figure(BigInt(m[2]) * 100n)} · not confirmed yet` : "Not confirmed yet", ways: WAYS.PAYMENT_PENDING };
      }
      case "REQUEST_ON_ITS_WAY":
        return { title: "A store request still on its way", line: "Issued and not received yet", ways: WAYS.REQUEST_ON_ITS_WAY };
      default:
        return { title: "Something is still open", line: "", ways: [] };
    }
  }

  const left = ends.length;
  async function refresh() {
    await Promise.all([status.refetch(), qc.invalidateQueries({ queryKey: [BO, s.branchId, "pos-order"] }), qc.invalidateQueries({ queryKey: [BO, s.branchId, "till"] })]);
  }

  async function run(e: (typeof ends)[number], way: Way) {
    setSaid(null);
    const done = (t: string) => {
      setSaid({ tone: "green", text: t });
      const open = sheetNow.current;
      // "Remove it" is not a tracked write, so the next sheet can be open (and typed in) before
      // this one's refresh ends: leave a sheet that belongs to another loose end as it is.
      if (open && (open.end.kind !== e.kind || open.end.subjectId !== e.subjectId)) return;
      setSheet(null);
      setText("");
    };
    try {
      if (way === "pay") return void router.push(`/manager/operations/floor${orderOf(e.orderId)?.tableId ? `?tableId=${orderOf(e.orderId)?.tableId}` : ""}`);
      if (way === "answer") return void router.push("/manager/approvals");
      const { title } = describe(e);
      if (way === "carry") await write.mutateAsync({ method: "POST", path: `/api/pos/orders/${e.subjectId}/carry-over`, body: text.trim() ? { reason: text.trim() } : {} });
      if (way === "walk") await write.mutateAsync({ method: "POST", path: `/api/pos/orders/${e.subjectId}/walk-out`, body: { reason: text.trim() } });
      if (way === "send") await write.mutateAsync({ method: "POST", path: `/api/pos/orders/${e.orderId}/send`, body: {} });
      if (way === "remove") await apiRequest(`/api/pos/orders/${e.orderId}/items/${e.subjectId}`, { method: "DELETE", token: s.token, branchId: s.branchId });
      if (way === "count") await write.mutateAsync({ method: "POST", path: `/api/tills/${e.subjectId}/reconcile`, body: { countedCash: Number(text.replace(/[^\d]/g, "")), varianceReason: "Counted at day close" } });
      if (way === "reference") await write.mutateAsync({ method: "POST", path: `/api/payments/${e.subjectId}/confirm-pending`, body: { reference: text.trim() } });
      if (way === "method") await write.mutateAsync({ method: "POST", path: `/api/payments/${e.subjectId}/change-method`, body: { method, reason: text.trim() } });
      if (way === "receive") await write.mutateAsync({ method: "POST", path: `/api/store-requests/${e.subjectId}/receive`, body: { pin: text } });
      if (way === "not-arrived") await write.mutateAsync({ method: "POST", path: `/api/store-requests/${e.subjectId}/not-arrived`, body: { pin: text } });
      await refresh();
      done(`${title}: ${WAY_WORD[way].toLowerCase()} — done.`);
    } catch (err) {
      setSaid({ tone: "red", text: boError(err) });
    }
  }

  /** T14 (T12 D18): carry every open table to tomorrow, one after the other; stops at the first refusal. */
  async function carryAll(list: typeof ends) {
    setSaid(null);
    let n = 0;
    try {
      for (const e of list) {
        await write.mutateAsync({ method: "POST", path: `/api/pos/orders/${e.subjectId}/carry-over`, body: {} });
        n += 1;
      }
      await refresh();
      setSaid({ tone: "green", text: `${n === 1 ? "1 open table" : `${n} open tables`} carried to tomorrow.` });
    } catch (err) {
      await refresh();
      setSaid({ tone: "red", text: `${n ? `${n} carried; then: ` : ""}${boError(err)}` });
    }
  }

  async function close() {
    if (!day) return;
    setClosing(true);
    setSaid(null);
    try {
      await write.mutateAsync({ method: "POST", path: "/api/day-close", body: { day } });
      await status.refetch();
      void router.push(`/manager/reports/day?from=${day}&to=${day}`);
    } catch (err) {
      setSaid({ tone: "red", text: boError(err, "The day did not close. Nothing was changed.") });
      await status.refetch();
    } finally {
      setClosing(false);
    }
  }

  const endsHour = settings.data?.businessDayEndsHour ?? 5;
  const dayWord = day ? new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`)) : "";
  const closeLabel = status.data?.closed ? "This day is closed" : left ? `Close the day · ${left} loose end${left === 1 ? "" : "s"} left` : closing ? "Closing…" : "Close the day";
  const closeButton = (phone: boolean) => (
    <Button tone="filled" size={phone ? "touch" : "laptop"} fill={phone} disabled={left > 0 || closing || !day || status.data?.closed} onClick={() => void close()}>
      {closeLabel}
    </Button>
  );
  const t = today.data?.totals ?? {};
  const c = (v: unknown) => toCents(v === null || v === undefined ? "0" : String(v));

  const sheetEl = (phone: boolean) => {
    if (!sheet) return null;
    const e = sheet.end as (typeof ends)[number];
    const d = describe(e);
    const size = phone ? "touch" : "laptop";
    if (sheet.way === "choose")
      return (
        <SheetLayer>
          <Sheet placement="bottom" title={d.title} summary={d.line} onClose={() => setSheet(null)}>
            <div className="flex flex-col gap-kit-8">
              {d.ways.map((w) => (
                <div key={w} className="flex w-full">
                  <Button tone="tonal" fill onClick={() => (w === "pay" || w === "answer" || w === "send" || w === "remove" ? void run(e, w) : setSheet({ end: e, way: w }))}>
                    {WAY_WORD[w]}
                  </Button>
                </div>
              ))}
            </div>
          </Sheet>
        </SheetLayer>
      );
    const way = sheet.way;
    const needs: Record<string, { label: string; hint?: string; ok: boolean; input?: "numeric" | "text"; password?: boolean }> = {
      carry: { label: "Why, if you want to say", ok: true },
      walk: { label: "What happened", hint: "The guests left without paying; the bill is closed as a walk-out with its value kept", ok: text.trim().length >= 3 },
      count: { label: "Cash counted in the drawer, UGX", hint: "Count first, then type the total; the drawer's expected figure stays hidden until you save", ok: /\d/.test(text), input: "numeric" },
      reference: { label: "The mobile-money reference", hint: "From the guest's message, at least 3 characters; the button opens once it is typed", ok: text.trim().length >= 3 },
      method: { label: "Why the method changes", ok: text.trim().length >= 3 },
      receive: { label: "Your PIN, to say it arrived in full", ok: /^\d{4,12}$/.test(text), input: "numeric", password: true },
      "not-arrived": { label: "Your PIN, to say it did not arrive", ok: /^\d{4,12}$/.test(text), input: "numeric", password: true },
    };
    const n = needs[way];
    return (
      <SheetLayer>
        <Sheet
          placement={phone ? "bottom" : "side"}
          title={WAY_WORD[way]}
          summary={d.title}
          onClose={() => { setSheet(null); setText(""); }}
          footer={
            <>
              <Button tone="text" size={size} onClick={() => { setSheet(null); setText(""); }}>Cancel</Button>
              <Button tone="filled" size={size} fill disabled={!n?.ok || write.isPending} onClick={() => void run(e, way)}>{write.isPending ? "Saving…" : WAY_WORD[way]}</Button>
            </>
          }
        >
          <div className="flex flex-col gap-kit-12">
            <Text variant="sup" tone="muted">{d.line}</Text>
            {way === "method" ? (
              <Segmented label="Paid by" value={method} onChange={setMethod} options={[{ key: "CASH", label: "Cash" }, { key: "CARD", label: "Card" }]} fill />
            ) : null}
            {n ? (
              <TextInput
                label={n.label}
                hint={n.hint}
                value={way === "count" && text ? figure(BigInt(text.replace(/[^\d]/g, "") || "0") * 100n) : text}
                onChange={(v) => setText(way === "count" ? v.replace(/[^\d]/g, "") : v)}
                inputMode={n.input}
                type={n.password ? "password" : "text"}
                autoComplete="off"
                figures={way === "count"}
                size={size}
              />
            ) : null}
          </div>
        </Sheet>
      </SheetLayer>
    );
  };

  return (
    <BackOfficeShell
      role="manager"
      laptopKey="more"
      phoneKey="today"
      panel={{
        trail: [{ label: "Today", onClick: () => void router.push("/manager/overview") }],
        title: day ? `Close ${dayWord}` : "Close the day",
        actions: closeButton(false),
      }}
      phoneTitle="Close the day"
      phoneSummary={day ? `${dayWord} · ${left} loose end${left === 1 ? "" : "s"}` : undefined}
      onPhoneBack={() => void router.push("/manager/overview")}
      phoneFooter={<div className="bg-kit-card px-kit-16 pb-kit-16 pt-kit-12 shadow-kit-foot">{closeButton(true)}</div>}
    >
      {(phone) => (
        <>
        {/* J1 (rule 26, D36): the open sheet sits outside the loading branch, so a refetch that
            briefly empties the status never throws it (and the typed reason) away. */}
        {sheetEl(phone)}
        {status.isError ? (
          <Failed what="The day's loose ends" onRetry={() => void status.refetch()} />
        ) : !status.data ? (
          <Skeleton rows={5} />
        ) : (
          <>
            {said ? <Banner tone={said.tone} title={said.text} /> : null}
            {status.data.closed ? (
              <Banner tone="amber" title={`${dayWord} was closed at ${clock(status.data.closedAt)}. The day report went to the owner.`} />
            ) : null}
            <div className={phone ? "flex flex-col gap-kit-14" : "grid grid-cols-3 items-start gap-kit-20"}>
              <div className={phone ? "flex flex-col gap-kit-14" : "col-span-2 flex flex-col gap-kit-12"}>
                {!phone ? (
                  <div className="flex flex-col">
                    <Text variant="row" as="h2">{left ? `${left} loose end${left === 1 ? "" : "s"} · each has a way out` : "No loose ends"}</Text>
                    <Text variant="sup" tone="muted">{`The day cannot close until the list is empty. Business day ends ${String(endsHour).padStart(2, "0")}:00 · now ${clock(new Date())}.`}</Text>
                  </div>
                ) : null}
                <Card label="Loose ends" size={phone ? "touch" : "laptop"}>
                  {left === 0 ? (
                    <Empty icon="done" line={status.data.closed ? "The day is closed." : "Nothing is left open. The day can close."} />
                  ) : phone ? (
                    <RowGroup>
                      {ends.map((e) => {
                        const d = describe(e);
                        return <Row key={`${e.kind}-${e.subjectId}`} title={d.title} line={`${d.line}${d.ways.length ? ` · ${d.ways.map((w) => WAY_WORD[w]).join(" or ")}` : ""}`} chevron={d.ways.length > 0} onClick={d.ways.length ? () => setSheet({ end: e, way: "choose" }) : undefined} />;
                      })}
                    </RowGroup>
                  ) : (
                    <div className="flex flex-col">
                      {ends.map((e, i) => {
                        const d = describe(e);
                        // A small heading before each kind, so a long list reads by kind.
                        const ofKind = ends.filter((x) => x.kind === e.kind);
                        // T14 (T12 D18): one way out for the whole group of open tables, not three buttons on every row.
                        const head = i === 0 || ends[i - 1].kind !== e.kind ? (
                          <div className="flex items-center justify-between gap-kit-12 px-kit-16 pb-kit-4 pt-kit-12">
                            <Text variant="cap" tone="muted" as="h3">{`${KIND_HEAD[e.kind] ?? "Other"} · ${ofKind.length}`}</Text>
                            {e.kind === "OPEN_TABLE" && ofKind.length > 1 ? (
                              <Button tone="text" size="laptop" disabled={write.isPending} onClick={() => void carryAll(ofKind)}>
                                {`Carry all ${ofKind.length} to tomorrow`}
                              </Button>
                            ) : null}
                          </div>
                        ) : null;
                        return (
                          <div key={`${e.kind}-${e.subjectId}`}>
                          {head}
                          <div data-loose-end={e.kind} className="flex items-center gap-kit-16 px-kit-16 py-kit-12 shadow-kit-line-bottom">
                            <div className="flex min-w-0 flex-1 flex-col">
                              <Text variant="body" strong>{d.title}</Text>
                              <Text variant="sup" tone="muted">{d.line}</Text>
                            </div>
                            <div className="flex flex-none flex-wrap justify-end gap-kit-8">
                              {e.kind === "OPEN_TABLE" && d.ways.length > 2 ? (
                                // T14 (T12 D18): the usual way out on the row; the rarer ones one tap away.
                                <>
                                  <Button tone="text" size="laptop" disabled={write.isPending} onClick={() => setSheet({ end: e, way: "choose" })}>
                                    Other ways
                                  </Button>
                                  <Button tone="tonal" size="laptop" disabled={write.isPending} onClick={() => setSheet({ end: e, way: "carry" })}>
                                    {WAY_WORD.carry}
                                  </Button>
                                </>
                              ) : (
                                d.ways.map((w) => (
                                  <Button key={w} tone="tonal" size="laptop" disabled={write.isPending} onClick={() => (w === "pay" || w === "answer" || w === "send" || w === "remove" ? void run(e, w) : setSheet({ end: e, way: w }))}>
                                    {WAY_WORD[w]}
                                  </Button>
                                ))
                              )}
                            </div>
                          </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              </div>
              <Section label="The day so far" phone={phone}>
                <div className="flex flex-col px-kit-20 pb-kit-8">
                  {[
                    ["Sales", `UGX ${figure(c(t.paidTotal))}`],
                    ["Voids", `UGX ${figure(c(t.voidValue))} · ${Number(t.voidLines ?? 0)}`],
                    ["Walk-outs", `UGX ${figure(c(t.walkOutValue))} · ${Number(t.walkOuts ?? 0)}`],
                    ["Tills", `${Number(t.tills ?? 0)}${tillIds.length ? ` · ${tillIds.length} not counted` : ""} · difference so far UGX ${figure(c(t.tillDifference))}`],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-start justify-between gap-kit-12 py-kit-8">
                      <Text variant="sup" tone="muted">{k}</Text>
                      <Text variant="body" strong align="end">{v}</Text>
                    </div>
                  ))}
                  <div className="py-kit-8">
                    <Text variant="small" tone="muted">When the day closes, the day report goes to the owner and sold-out marks clear.</Text>
                  </div>
                </div>
              </Section>
            </div>
          </>
        )}
        </>
      )}
    </BackOfficeShell>
  );
}
