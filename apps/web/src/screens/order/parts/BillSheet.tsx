/**
 * Print bill (drawing Bill-Phone; the laptop uses the same sheet in the middle).
 *
 * Step 1, the bill as the guest will see it, from the order on screen: "This is a bill, not a
 * receipt", the printer it goes to, Split this bill, and the one filled "Print bill · UGX …".
 * Step 2, after T13 saved it (POST /bill/print): the bill's number and version ("Version 2
 * replaces version 1" after a new round), the printer's answer read from its queue, and the
 * printed paper itself (its venue header comes from the venue's settings). If no printer takes
 * the job, the bill opens here to print from this screen or save as a PDF (T14 decision 9).
 */
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { Banner, Button, Row, RowGroup, Sheet, Text, type SheetPlacement } from "@/components/kit";
import { useAttemptKey } from "@/screens/shared/attempt-key";
import { shortNumber } from "@/screens/shared/words";

import { formatMoney, groupShillings, toMinor } from "../data/money";
import { choicesText, type OrderLineModel } from "../data/order";
import { listPrintJobs, printBillOnServer, printKey, readDocument, type PrintedBill, type PrintJob } from "../data/printing";
import { live as liveQuery, useEvery } from "@/lib/api/live"; // `live` is a local name below

type Ctx = { token: string; branchId: string };

type Props = {
  placement: SheetPlacement;
  ctx: Ctx | null;
  orderId: string;
  title: string;
  meta: string;
  lines: OrderLineModel[];
  totalMinor: number;
  /** The server says the printed bill differs from the order now. */
  changed: boolean;
  lastVersion: number | null;
  onSplit?: () => void;
  onPrinted: (bill: PrintedBill) => void;
  onClose: () => void;
};

/** The printer's answer, in words. */
export function jobWords(job: PrintJob | null, waitedMs: number): { tone: "green" | "amber" | "red"; title: string; detail?: string } {
  if (!job) return { tone: "amber", title: "Sent to the bill printer", detail: "Waiting for the printer to take it." };
  if (job.status === "PRINTED") {
    const at = job.printedAt ? new Date(job.printedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" }) : null;
    return { tone: "green", title: at ? `Printed at ${at}` : "Printed" };
  }
  if (job.status === "FAILED") return { tone: "red", title: "The printer could not print it", detail: `${job.lastError ?? "No reason given"}. Print it from this screen, or retry from the print queue.` };
  if (job.status === "PRINTING") return { tone: "amber", title: "Printing…" };
  return waitedMs > 10_000
    ? { tone: "amber", title: "No printer has taken it yet", detail: "Print it from this screen, or save it as a PDF. It stays in the print queue." }
    : { tone: "amber", title: "Sent to the bill printer", detail: "Waiting for the printer to take it." };
}

/** Print a document from this screen: the browser's own print dialog on a hidden frame. */
export function printHere(html: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.setAttribute("sandbox", "allow-same-origin allow-modals");
  frame.style.position = "fixed";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  frame.srcdoc = html;
  frame.onload = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    window.setTimeout(() => frame.remove(), 60_000);
  };
  document.body.appendChild(frame);
}

export function savePdf(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** The paper's lines, from the 80 mm HTML (bold lines marked). */
export function paperLines(html: string): Array<{ text: string; bold: boolean }> {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return Array.from(doc.body.querySelectorAll("div")).map((d) => ({ text: (d.textContent ?? "").replace(/ /g, " ").trim(), bold: d.classList.contains("b") }));
}

export function BillSheet({ placement, ctx, orderId, title, meta, lines, totalMinor, changed, lastVersion, onSplit, onPrinted, onClose }: Props) {
  const attempt = useAttemptKey();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [printed, setPrinted] = useState<{ bill: PrintedBill; job: PrintJob; at: number } | null>(null);
  const [paper, setPaper] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // The job's answer, read from its station's queue until it is printed or failed (a minute at most).
  const jobQ = useQuery({
    queryKey: ["order-screen", "print-job", printed?.job.id],
    enabled: Boolean(ctx && printed),
    queryFn: async () => (await listPrintJobs(ctx as Ctx, printed!.job.station)).find((j) => j.id === printed!.job.id) ?? printed!.job,
    ...liveQuery((q: { state: { data?: PrintJob } }): number | false => (q.state.data && ["PRINTED", "FAILED"].includes(q.state.data.status)) || (printed && Date.now() - printed.at > 60_000) ? false : 2_000),
    retry: false,
  });
  useEvery(printed ? 1_000 : null, () => setNow(Date.now()));
  useEffect(() => {
    if (!printed || !ctx) return;
    let live = true;
    void readDocument(ctx, printed.job.html, "html").then((h) => live && setPaper(h)).catch(() => live && setPaper(null));
    return () => {
      live = false;
    };
  }, [printed, ctx]);

  const print = async () => {
    if (!ctx || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await printBillOnServer(ctx, orderId, attempt.for(`${orderId}:${totalMinor}:${lines.length}`, () => printKey("bill", orderId)));
      attempt.done();
      setPrinted({ ...r, at: Date.now() });
      onPrinted(r.bill);
    } catch (e) {
      const code = e && typeof e === "object" && "details" in e ? ((e as { details?: { code?: string } }).details?.code ?? null) : null;
      setError(code === "BILL_EMPTY" ? "There is nothing on this bill yet." : code === "BILL_NOT_OPEN" ? "This bill is closed. Print its receipt instead." : e instanceof Error && e.message ? `${e.message}. Nothing was printed.` : "That did not go through. Nothing was printed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (printed) {
    const b = printed.bill;
    const job = jobQ.data ?? printed.job;
    const words = jobWords(job, now - printed.at);
    const head = b.made === "NEW_VERSION" ? `Version ${b.version} replaces version ${b.replacesVersion}` : b.made === "AGAIN" ? `Version ${b.version}, printed again` : "Version 1";
    const shown = paper ? paperLines(paper) : [];
    const rule = shown.findIndex((l) => /^-{8,}$/.test(l.text));
    const header = rule > 0 ? shown.slice(0, rule) : [];
    const printedLines = lines.filter((l) => l.state === "sent");
    const phone = placement === "bottom";
    const savePdfButton = (
      <Button tone="text" disabled={!ctx} onClick={() => void readDocument(ctx as Ctx, job.pdf, "pdf").then((blob) => savePdf(blob, `${b.billNumber}-v${b.version}.pdf`)).catch(() => setError("The PDF could not be read. Try again."))}>
        Save as PDF
      </Button>
    );
    return (
      <Sheet
        placement={placement}
        title={`Bill ${shortNumber(b.billNumber)}`}
        summary={`${title} · ${head} · ${formatMoney(toMinor(b.total) ?? totalMinor)}`}
        onClose={onClose}
        footer={
          <>
            {/* T14 (review round 2): the bill is already sent, so Done is the one filled action at every
                size; on a phone "Save as PDF" moves into the sheet's body, so two buttons fit the foot. */}
            {phone ? null : savePdfButton}
            <span className="flex-1" />
            <Button tone="tonal" disabled={!paper} onClick={() => paper && printHere(paper)}>
              Print here
            </Button>
            <Button tone="filled" onClick={onClose}>
              Done
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-kit-12" data-order-bill-printed data-bill-number={b.billNumber} data-bill-version={b.version} data-job-status={job.status}>
          <Banner tone={words.tone} title={words.title} detail={words.detail} />
          {/* T14 (review round 1): the venue once, then what the bill lists and its total. The paper's
              own header lines are cut at 80 mm by the API (a long address), so they are not repeated here. */}
          <div className="flex flex-col rounded-kit-control bg-kit-canvas px-kit-16 py-kit-12" data-bill-paper-head>
            {header.length ? <Text variant="row" align="center">{header[0].text}</Text> : <Text variant="sup" tone="muted" align="center">Reading the printed bill…</Text>}
            {printedLines.map((l) => (
              <div key={l.key} className="flex min-h-kit-row-s items-center justify-between gap-kit-12">
                <Text variant="sup">{`${l.quantity} ${l.name}`}</Text>
                <Text variant="sup">{groupShillings(l.lineMinor)}</Text>
              </div>
            ))}
            <div className="flex min-h-kit-row items-center justify-between gap-kit-12 shadow-kit-line-top">
              <Text variant="row">Total</Text>
              <Text variant="row">{formatMoney(toMinor(b.total) ?? totalMinor)}</Text>
            </div>
          </div>
          <Text variant="small" tone="muted">This is a bill, not a receipt. The cashier gives the receipt when it is paid.</Text>
          {phone ? <div>{savePdfButton}</div> : null}
          {error ? <Text variant="sup" tone="red">{error}</Text> : null}
        </div>
      </Sheet>
    );
  }

  const live = lines.filter((l) => l.state === "sent");
  return (
    <Sheet
      placement={placement}
      title="Bill"
      summary={[title, meta].filter(Boolean).join(" · ")}
      onClose={onClose}
      footer={
        <>
          <Button tone="text" onClick={onClose}>
            Cancel
          </Button>
          <span className="flex-1" />
          <Button tone="filled" disabled={busy || live.length === 0} onClick={() => void print()}>
            {busy ? "Printing…" : changed && lastVersion ? `Print version ${lastVersion + 1} · ${formatMoney(totalMinor)}` : `Print bill · ${formatMoney(totalMinor)}`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-kit-12" data-order-bill-preview>
        {changed && lastVersion ? <Banner tone="amber" title="Bill changed" detail={`Something was added or taken off after version ${lastVersion} was printed. Print the new one for the guest.`} /> : null}
        <div className="flex flex-col rounded-kit-control bg-kit-canvas px-kit-16 py-kit-12">
          {live.map((l) => (
            <div key={l.key} className="flex min-h-kit-row-s items-center justify-between gap-kit-12">
              <Text variant="sup">{`${l.quantity} ${l.name}${choicesText(l) ? `, ${choicesText(l).toLowerCase()}` : ""}`}</Text>
              <Text variant="sup">{groupShillings(l.lineMinor)}</Text>
            </div>
          ))}
          <div className="flex min-h-kit-row items-center justify-between gap-kit-12 shadow-kit-line-top">
            <Text variant="row">Total</Text>
            <Text variant="row">{formatMoney(totalMinor)}</Text>
          </div>
        </div>
        <Text variant="small" tone="muted">This is a bill, not a receipt. The cashier gives the receipt when it is paid.</Text>
        {onSplit ? (
          <RowGroup>
            <Row title="Split this bill" line="By guest, by item or by amount" size="settings" chevron onClick={onSplit} />
          </RowGroup>
        ) : null}
        {error ? <Text variant="sup" tone="red">{error}</Text> : null}
      </div>
    </Sheet>
  );
}
