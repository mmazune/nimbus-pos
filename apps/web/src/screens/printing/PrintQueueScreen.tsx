/**
 * The print queue of each station (the /api/print-jobs). No drawing exists for
 * it: it follows the drawing patterns of Supervisor-Approvals (a list in one card, each row with
 * a pill and one action in its sheet) and is drawn in reports/T14-print-queue-drawing.html
 * (T14 decision 10).
 *
 * A station is a queue (BILL, RECEIPT, or one the venue names). Each job shows what it is, when
 * it was asked, its status and the printer's last error. A failed job is retried; a printed one
 * printed again (a copy, marked as a copy by the server). "Print the next one here" makes this
 * screen the printer: it takes the oldest waiting job, opens it in the browser's print dialog and
 * marks it printed, so a venue with no printer still works through the queue.
 */
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { Banner, Button, Card, Chip, Pill, Row, RowGroup, Sheet, Text, type PillTone } from "@/components/kit";
import { useTouchHeader } from "@/components/pos-shell/TouchShell";
import { apiRequest } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/AuthProvider";
import { ugx } from "@/lib/backoffice/money";

import { useWide } from "../floor/useWide";
import { printHere } from "../order/parts/BillSheet";
import { listPrintJobs, markPrinted, printAgain, printKey, readDocument, retryJob, takeNext, type PrintJob } from "../order/data/printing";
import { errorWords, shortNumber } from "../shared/words";
import { live } from "@/lib/api/live";

const STATUS: Record<string, { word: string; tone: PillTone }> = {
  QUEUED: { word: "Waiting", tone: "amber" },
  PRINTING: { word: "Printing", tone: "brand" },
  PRINTED: { word: "Printed", tone: "green" },
  FAILED: { word: "Failed", tone: "red" },
};

const STATION_WORD: Record<string, string> = { BILL: "Bills", RECEIPT: "Receipts" };

function hhmm(iso: string | null) {
  return iso ? new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" }) : "";
}

export function jobTitle(j: PrintJob) {
  const what = j.kind === "BILL" ? "Bill" : j.kind === "RECEIPT" ? "Receipt" : "Document";
  return j.copyOfJobId ? `${what}, a copy` : what;
}

export function PrintQueueScreen() {
  const { accessToken, branchId } = useAuth();
  const qc = useQueryClient();
  const wide = useWide();
  const ctx = useMemo(() => (accessToken && branchId ? { token: accessToken, branchId } : null), [accessToken, branchId]);
  const [station, setStation] = useState("BILL");
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "green" | "red" | "amber"; text: string } | null>(null);

  const q = useQuery({
    queryKey: ["print-queue", branchId],
    enabled: Boolean(ctx),
    ...live(5_000),
    queryFn: () => listPrintJobs(ctx!),
  });
  const all = q.data ?? [];
  const stations = Array.from(new Set(["BILL", "RECEIPT", ...all.map((j) => j.station)]));
  // Newest first on screen; the server keeps the queue oldest first.
  const rows = all.filter((j) => j.station === station).slice().reverse();
  const waiting = rows.filter((j) => j.status === "QUEUED").length;
  const failed = rows.filter((j) => j.status === "FAILED").length;
  const chosen = all.find((j) => j.id === open) ?? null;
  // T14 (review rounds 1 and 2): each job names its table, read from its order (one cached read per
  // order), and which print of that order's document it is. J1: a bill job also says which bill the
  // paper was, its version and its total, as the server kept them when it printed.
  const orderIds = Array.from(new Set(rows.map((j) => j.orderId).filter((x): x is string => Boolean(x))));
  const orders = useQueries({
    queries: orderIds.map((id) => ({
      queryKey: ["print-queue", "order", id],
      enabled: Boolean(ctx),
      staleTime: 60_000,
      queryFn: () => apiRequest<{ table?: { label?: string | null } | null }>(`/api/pos/orders/${encodeURIComponent(id)}`, ctx!).catch(() => null),
    })),
  });
  const orderOf = new Map(orderIds.map((id, i) => [id, orders[i]?.data ?? null]));
  // Oldest first (the server's order), per order and kind: the first print, the second, … copies included.
  const printNo = new Map<string, number>();
  const prints = new Map<string, number>();
  for (const j of all.filter((x) => x.station === station)) {
    const k = `${j.orderId ?? j.id}:${j.kind}`;
    prints.set(k, (prints.get(k) ?? 0) + 1);
    printNo.set(j.id, prints.get(k) ?? 1);
  }
  const jobWhat = (j: PrintJob) => {
    const table = j.orderId ? (orderOf.get(j.orderId)?.table?.label ?? null) : null;
    const of = prints.get(`${j.orderId ?? j.id}:${j.kind}`) ?? 1;
    const bill = j.billNumber ? `bill ${shortNumber(j.billNumber)}${j.version && j.version > 1 ? `, version ${j.version}` : ""}` : null;
    const total = j.total ? ugx(j.total) : null;
    return [table, bill, total, of > 1 ? `print ${printNo.get(j.id)} of ${of}` : null].filter(Boolean).join(" · ") || null;
  };

  useTouchHeader({ title: "Print queue", summary: q.data ? `${STATION_WORD[station] ?? station} · ${waiting} waiting${failed ? ` · ${failed} failed` : ""}` : undefined, asAt: q.dataUpdatedAt || undefined });

  const act = async (fn: () => Promise<unknown>, done: string) => {
    if (!ctx || busy) return;
    setBusy(true);
    setNote(null);
    try {
      await fn();
      setNote({ tone: "green", text: done });
      setOpen(null);
    } catch (e) {
      setNote({ tone: "red", text: errorWords(e, "That did not go through. Nothing changed. Try again.") });
    } finally {
      setBusy(false);
      void qc.invalidateQueries({ queryKey: ["print-queue"] });
    }
  };

  const printNextHere = () =>
    act(async () => {
      const job = await takeNext(ctx!, station);
      if (!job) throw new Error("Nothing is waiting on this queue");
      const html = await readDocument(ctx!, job.html, "html");
      printHere(html);
      await markPrinted(ctx!, job.id);
    }, "Opened in this screen’s print dialog and marked printed.");

  const list = (
    <Card padding="regular" label="Print queue">
      <div className="flex flex-col gap-kit-12" data-print-queue={station}>
        <div className="flex flex-wrap gap-kit-8" role="group" aria-label="Stations">
          {stations.map((s) => (
            <Chip key={s} label={STATION_WORD[s] ?? s} count={all.filter((j) => j.station === s && j.status !== "PRINTED").length || undefined} current={s === station} ground="card" onClick={() => { setStation(s); setOpen(null); }} />
          ))}
        </div>
        {/* A refusal (another station took the job) has a way forward: read the queue again now. */}
        {note ? <Banner tone={note.tone} title={note.text} action={note.tone === "red" ? { label: "Look again", onClick: () => { setNote(null); void q.refetch(); } } : undefined} /> : null}
        {q.isError ? <Banner tone="red" title="The print queue could not be read" detail={errorWords(q.error, "Try again in a moment.")} action={{ label: "Try again", onClick: () => void q.refetch() }} /> : null}
        {!q.data && !q.isError ? <Text variant="body" tone="muted">Reading the queue…</Text> : null}
        {q.data && rows.length === 0 ? <Text variant="body" tone="muted">Nothing has been sent to this printer today.</Text> : null}
        <RowGroup>
          {rows.map((j) => (
            <Row
              key={j.id}
              title={[jobTitle(j), jobWhat(j)].filter(Boolean).join(" · ")}
              line={[`Asked ${hhmm(j.createdAt)}`, j.printedAt ? `printed ${hhmm(j.printedAt)}` : null, j.attempts > 1 ? `${j.attempts} tries` : null, j.status === "FAILED" && j.lastError ? j.lastError : null].filter(Boolean).join(" · ")}
              trailing={<Pill tone={(STATUS[j.status] ?? STATUS.QUEUED).tone}>{(STATUS[j.status] ?? STATUS.QUEUED).word}</Pill>}
              current={j.id === open}
              chevron
              onClick={() => setOpen(j.id)}
            />
          ))}
        </RowGroup>
      </div>
    </Card>
  );

  const sheet = chosen ? (
    <Sheet
      placement={wide.phone ? "bottom" : "middle"}
      title={[jobTitle(chosen), jobWhat(chosen)].filter(Boolean).join(" · ")}
      summary={[STATION_WORD[chosen.station] ?? chosen.station, `asked ${hhmm(chosen.createdAt)}`, (STATUS[chosen.status] ?? STATUS.QUEUED).word].join(" · ")}
      onClose={() => setOpen(null)}
      footer={
        <>
          <Button tone="text" onClick={() => setOpen(null)}>
            Close
          </Button>
          <span className="flex-1" />
          <Button tone="tonal" disabled={busy} onClick={() => void act(async () => printHere(await readDocument(ctx!, chosen.html, "html")), "Opened in this screen’s print dialog.")}>
            Print here
          </Button>
          {chosen.status === "FAILED" ? (
            <Button tone="filled" disabled={busy} onClick={() => void act(() => retryJob(ctx!, chosen.id), "Sent to the printer again.")}>
              Retry
            </Button>
          ) : chosen.status === "PRINTED" ? (
            <Button tone="filled" disabled={busy} onClick={() => void act(() => printAgain(ctx!, chosen.id, printKey("again", chosen.id)), "A copy went to the printer.")}>
              Print again
            </Button>
          ) : null}
        </>
      }
    >
      <div className="flex flex-col gap-kit-8" data-print-job={chosen.id} data-print-status={chosen.status}>
        {chosen.status === "FAILED" ? <Banner tone="red" title="The printer could not print it" detail={chosen.lastError ?? "No reason given"} /> : null}
        {chosen.status === "QUEUED" ? <Text variant="sup" tone="muted">Waiting for the printer to take it. If no printer is set up, print it here.</Text> : null}
        {chosen.status === "PRINTING" ? <Text variant="sup" tone="muted">A printer has taken it and has not answered yet.</Text> : null}
        {chosen.copyOfJobId ? <Text variant="sup" tone="muted">A copy: the paper says so.</Text> : null}
      </div>
    </Sheet>
  ) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-kit-14 px-kit-16 pb-kit-16 pt-kit-14 sm:px-kit-32 sm:pt-kit-16" data-print-queue-screen>
      <div className="min-h-0 flex-1 overflow-y-auto">{list}</div>
      <div className="flex flex-none justify-end">
        <Button tone="filled" disabled={busy || waiting === 0} onClick={() => void printNextHere()}>
          {waiting ? `Print the next one here · ${waiting} waiting` : "Nothing waiting"}
        </Button>
      </div>
      {sheet}
    </div>
  );
}
