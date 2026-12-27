import { useRouter } from "next/router";
import { useMemo, useState } from "react";

import { Banner } from "@/components/kit";
import { useBoQuery } from "@/lib/backoffice/api";
import { figure, toCents } from "@/lib/backoffice/money";
import type { ReportAnswer } from "@/lib/backoffice/reports";
import type { BackOfficeRole } from "@/lib/backoffice/role";
import { useBackOffice } from "@/lib/backoffice/session";
import type { Movement } from "@/lib/backoffice/stock";
import { clock } from "@/lib/backoffice/time";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Failed, Skeleton } from "@/screens/backoffice/parts";
import { specOf, type View } from "@/screens/backoffice/report-book";
import {
  NotYours,
  REPORTS_PATH,
  ReportBody,
  ReportControls,
  SideCard,
  periodMeta,
  useDownload,
  useLookups,
  useReportAnswer,
  useReportBook,
  useReportFrame,
} from "@/screens/backoffice/ReportScreen";

const c = (v: unknown) => toCents(v === null || v === undefined ? "0" : String(v));
/** Stock leaving reads negative in the book; a page of what was thrown away shows how much, so plain. */
const out = (v: unknown) => { const x = c(v); return x < 0n ? -x : x; };

/**
 * Waste and sold out (drawing Manager-Waste-Report; report 18 with 13, 19 and 20 beside it):
 * what was thrown away in the period, biggest first, why, how much and what it cost; staff meals
 * counted apart (never waste, R21); what went missing; the count differences; and what sold out,
 * with the drawn "sales it probably cost" left as the estimate the server does not make yet (its card says only when each ran out).
 */
export function WasteReportScreen() {
  const s = useBackOffice();
  const router = useRouter();
  const role = (s.role ?? "manager") as BackOfficeRole;
  const book = useReportBook();
  const entry = book.data?.reports.find((r) => r.key === "waste");
  const allowed = entry ? s.permissions.has(entry.right) : null;
  const frame = useReportFrame("today");
  const on = Boolean(allowed);
  const waste = useReportAnswer("waste", frame, {}, on);
  const meals = useReportAnswer("staff-meals", frame, {}, on);
  const counts = useReportAnswer("count-differences", frame, {}, on && s.permissions.has("pos:reports:stock-variance:generate"));
  const soldOut = useReportAnswer("sold-out", frame, {}, on);
  const missing = useBoQuery<{ data: Movement[] }>(["stock", "moves", "missing"], on ? "/api/stock/movements?type=MISSING&take=500" : null, { branchId: frame.branchId });
  const lookups = useLookups(frame);
  const download = useDownload("waste", frame);
  const [shown, setShown] = useState(25);

  const view = useMemo<(View & { mealsLine: { key: string; label: string; value: string } }) | null>(() => {
    const w = waste.data as ReportAnswer | undefined;
    if (!w) return null;
    const base = specOf("waste")!.view(w, lookups);
    const win = w.window;
    const gone = (missing.data?.data ?? []).filter((m) => m.createdAt >= win.start && m.createdAt < win.end);
    const goneValue = gone.reduce((a, m) => a + out(m.value), 0n);
    const cd = (counts.data as ReportAnswer | undefined)?.rows ?? [];
    const cdValue = cd.reduce((a, r) => a + c(r.value), 0n);
    const mealsT = (meals.data as ReportAnswer | undefined)?.totals;
    return {
      ...base,
      // J1 (RF S18, D21): the book's "Lost between stores" tile is kept beside "Thrown away"; four
      // tiles at most, so staff meals (never waste, R21) move to their own card at the side.
      mealsLine: { key: "meals", label: "Staff meals, UGX", value: figure(out(mealsT?.value)) },
      tiles: [
        ...base.tiles.slice(0, 2),
        { key: "missing", label: "Missing, UGX", value: figure(goneValue), line: `${gone.length} entr${gone.length === 1 ? "y" : "ies"}` },
        { key: "counts", label: "Count differences, UGX", value: cdValue > 0n ? `+${figure(cdValue)}` : figure(cdValue), line: `${cd.filter((r) => r.managerNote).length} with a note` },
      ],
    };
  }, [waste.data, meals.data, counts.data, missing.data, lookups]);

  const outs = ((soldOut.data as ReportAnswer | undefined)?.rows ?? []).map((r, i) => ({
    key: `${r.item}-${i}`,
    label: `${r.item} · ${clock(String(r.from))} to ${r.to ? clock(String(r.to)) : "close"}`,
    value: r.salesProbablyLost === null || r.salesProbablyLost === undefined ? "no estimate yet" : `about ${figure(c(r.salesProbablyLost))}`,
  }));
  const back = () => void router.push(REPORTS_PATH[role]);

  return (
    <BackOfficeShell
      role={["manager", "owner", "accountant"]}
      laptopKey={role === "manager" ? "stock" : "reports"}
      phoneKey="reports"
      panel={{
        trail: role === "manager" ? [{ label: "Stock", onClick: () => void router.push("/manager/stock") }, { label: "Reports", onClick: back }] : [{ label: "Reports", onClick: back }],
        title: "Waste and sold out",
        meta: [periodMeta(frame), frame.branchList.length > 1 ? frame.branchName : null].filter(Boolean).join(" · "),
        actions: <ReportControls frame={frame} phone={false} busy={download.busy} onDownload={() => void download.run("Waste")} showBranch />,
      }}
      phoneTitle="Waste and sold out"
      phoneSummary={periodMeta(frame, true)}
      onPhoneBack={back}
    >
      {(phone) => {
        if (allowed === false) return <NotYours role={role} />;
        return (
          <>
            {phone ? <ReportControls frame={frame} phone busy={download.busy} onDownload={() => void download.run("Waste")} showBranch part="period" /> : null}
            {download.said ? <Banner tone={download.said.tone} title={download.said.text} /> : null}
            {waste.isError ? (
              <Failed what="Waste" onRetry={() => void waste.refetch()} />
            ) : !view ? (
              <Skeleton rows={5} />
            ) : (
              <ReportBody
                view={{ ...view, side: [] }}
                phone={phone}
                shown={shown}
                onMore={() => setShown(shown + 25)}
                extraSide={
                  <>
                    <SideCard label="Staff meals · counted apart, never waste" lines={[view.mealsLine]} quiet="No staff meals." phone={phone} />
                    <SideCard label="Sold out · when it ran out" lines={outs} quiet="Nothing sold out." phone={phone} />
                    {view.side.map((sd) => <SideCard key={sd.label} label={sd.label} lines={sd.lines} quiet={sd.quiet} phone={phone} />)}
                  </>
                }
              />
            )}
            {phone ? <ReportControls frame={frame} phone busy={download.busy} onDownload={() => void download.run("Waste")} part="download" /> : null}
          </>
        );
      }}
    </BackOfficeShell>
  );
}
