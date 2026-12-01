import { useRouter } from "next/router";
import { useState } from "react";

import { Banner, Button, Card, Row, RowGroup, Segmented, Text } from "@/components/kit";
import { boError } from "@/lib/backoffice/api";
import type { BackOfficeRole } from "@/lib/backoffice/role";
import { useBackOffice } from "@/lib/backoffice/session";
import {
  createManagerReportCsvExport,
  downloadManagerReportExport,
  generateManagerReport,
  saveManagerReportDownload,
} from "@/lib/manager/reports-api";

import { BackOfficeShell } from "./BackOfficeShell";

type Report = { path: string; title: string; line: string; right: string; roles: readonly BackOfficeRole[] };

/**
 * The reports that answer today (the report generators), by the person's own
 * rights. The 24 reports of `05-reports.md` with their own screens wait for T9's
 * report engine; those listed here download as CSV, the format the API gives.
 */
const REPORTS: readonly Report[] = [
  { path: "daily-sales", title: "Sales", line: "Sales, tax and bills for the period", right: "pos:reports:daily-sales:generate", roles: ["manager", "owner", "accountant"] },
  { path: "payment-mix", title: "Payments by method", line: "Cash, card and mobile money", right: "pos:reports:payment-mix:generate", roles: ["manager", "owner", "accountant"] },
  { path: "sales-by-hour", title: "Sales by hour", line: "When the money came in", right: "pos:reports:sales-by-hour:generate", roles: ["manager", "owner"] },
  { path: "top-items", title: "What sold most", line: "Items by quantity and value", right: "pos:reports:top-items:generate", roles: ["manager", "owner"] },
  { path: "sales-by-category", title: "Sales by group", line: "Each menu group's share", right: "pos:reports:sales-by-category:generate", roles: ["manager", "owner"] },
  { path: "voids-summary", title: "Voids", line: "What was voided and its value", right: "pos:reports:voids:generate", roles: ["manager", "owner"] },
  { path: "discounts-summary", title: "Discounts", line: "Discounts given and their value", right: "pos:reports:discounts:generate", roles: ["manager", "owner", "accountant"] },
  { path: "refunds-summary", title: "Refunds", line: "Money given back", right: "pos:reports:refunds:generate", roles: ["manager", "owner", "accountant"] },
  { path: "cash-variance", title: "Till differences", line: "Counted against expected, per till", right: "pos:reports:cash-variance:generate", roles: ["manager", "owner", "accountant"] },
  { path: "wastage-summary", title: "Waste", line: "Stock taken out as waste", right: "pos:reports:wastage:generate", roles: ["manager", "owner", "accountant"] },
  { path: "low-stock", title: "Low stock", line: "Items under their reorder level", right: "pos:reports:low-stock:generate", roles: ["manager", "owner", "accountant"] },
  { path: "reservation-summary", title: "Bookings", line: "Bookings, seated and no-shows", right: "pos:reports:reservations:generate", roles: ["manager", "owner"] },
];

const PERIODS = [
  { key: "DAY", label: "Today" },
  { key: "WEEK", label: "This week" },
  { key: "MONTH", label: "This month" },
] as const;

export function ReportsScreen({ role }: { role: BackOfficeRole }) {
  const s = useBackOffice();
  const router = useRouter();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["key"]>("DAY");
  const [busy, setBusy] = useState<string | null>(null);
  const [said, setSaid] = useState<{ tone: "amber" | "red"; text: string } | null>(null);
  const list = REPORTS.filter((r) => r.roles.includes(role) && s.permissions.has(r.right));
  const periodWord = PERIODS.find((p) => p.key === period)?.label.toLowerCase() ?? "";

  async function download(r: Report) {
    if (!s.token || !s.branchId) return;
    setBusy(r.path);
    setSaid(null);
    try {
      const run = await generateManagerReport(s.token, s.branchId, r.path, { reportWindow: period });
      const artifact = await createManagerReportCsvExport(s.token, s.branchId, run.id);
      const file = await downloadManagerReportExport(s.token, s.branchId, artifact.id, `${r.path}-${period.toLowerCase()}.csv`);
      saveManagerReportDownload(file);
      setSaid({ tone: "amber", text: `${r.title}, ${periodWord}: downloaded.` });
    } catch (e) {
      setSaid({ tone: "red", text: boError(e, `${r.title} could not be made. Nothing was saved; try again.`) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <BackOfficeShell
      role={role}
      laptopKey={role === "manager" ? "more" : "reports"}
      phoneKey="reports"
      panel={{ trail: [{ label: "Reports" }], title: `${list.length} reports`, meta: s.branchName }}
      phoneTitle="Reports"
      phoneSummary={s.branchName}
    >
      {(phone) => (
        <div className={phone ? "flex flex-col gap-kit-14" : "flex max-w-4xl flex-col gap-kit-16"}>
          <Segmented label="Period" value={period} onChange={(k) => setPeriod(k as typeof period)} options={PERIODS} fill={phone} />
          {said ? <Banner tone={said.tone} title={said.text} /> : null}
          <Card label="Reports" size={phone ? "touch" : "laptop"}>
            <RowGroup>
              {list.map((r) => (
                <Row
                  key={r.path}
                  title={r.title}
                  line={r.line}
                  trailing={
                    <Button tone="tonal" size={phone ? "touch" : "laptop"} disabled={busy !== null} onClick={() => void download(r)}>
                      {busy === r.path ? "Making…" : "Download"}
                    </Button>
                  }
                />
              ))}
            </RowGroup>
          </Card>
          <Text variant="sup" tone="muted">Each report is made from what was recorded and downloads as a spreadsheet (CSV).</Text>
          {role === "manager" ? (
            <div className="flex flex-wrap gap-kit-8">
              <Button tone="tonal" onClick={() => void router.push("/manager/reports/waste")}>Waste and sold out today</Button>
              <Button tone="text" onClick={() => void router.push("/manager/reports/runs")}>Reports made before</Button>
            </div>
          ) : null}
        </div>
      )}
    </BackOfficeShell>
  );
}

