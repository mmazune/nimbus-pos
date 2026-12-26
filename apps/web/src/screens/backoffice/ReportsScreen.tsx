import { useRouter } from "next/router";

import { Button, Card, Row, RowGroup, Text } from "@/components/kit";
import type { BackOfficeRole } from "@/lib/backoffice/role";
import { useBackOffice } from "@/lib/backoffice/session";

import { BackOfficeShell } from "./BackOfficeShell";
import { Failed, Skeleton } from "./parts";
import { REPORT_SPECS } from "./report-book";
import { REPORTS_PATH, useReportBook } from "./ReportScreen";

/**
 * Who reads each report by default (docs/direction/05-reports.md, "Reads it"), by report number.
 * The list shows these first; any other report the server lets the person open follows under
 * "Also open to you" (rights follow R14: the server's right decides, the table orders).
 */
const READS: Record<BackOfficeRole, readonly number[]> = {
  manager: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 19, 20, 21, 22, 24],
  owner: [1, 3, 7, 8, 10, 13, 18, 20],
  accountant: [6, 9, 14, 16, 20, 21, 22, 23],
};

/** The report book: every report the person may open, one tap to its answer. */
export function ReportsScreen({ role }: { role: BackOfficeRole }) {
  const s = useBackOffice();
  const router = useRouter();
  const book = useReportBook();
  const mine = (book.data?.reports ?? []).filter((r) => s.permissions.has(r.right));
  const first = mine.filter((r) => READS[role].includes(r.number));
  const also = mine.filter((r) => !READS[role].includes(r.number));
  const open = (key: string) => void router.push(`${REPORTS_PATH[role]}/${key}`);
  const list = (rs: typeof mine, label: string, phone: boolean) => (
    <Card label={label} size={phone ? "touch" : "laptop"}>
      <div className="px-kit-20 pt-kit-16">
        <Text variant="cap" tone="muted" as="h2">{label}</Text>
      </div>
      <RowGroup>
        {rs.map((r) => {
          const spec = REPORT_SPECS.find((x) => x.key === r.key);
          return <Row key={r.key} title={spec?.title ?? r.title} line={spec?.line ?? r.question} chevron onClick={() => open(r.key)} />;
        })}
      </RowGroup>
    </Card>
  );

  return (
    <BackOfficeShell
      role={role}
      laptopKey={role === "manager" ? "more" : "reports"}
      phoneKey="reports"
      panel={{ trail: [{ label: "Reports" }], title: `${mine.length} reports`, meta: s.branchName }}
      phoneTitle="Reports"
      phoneSummary={s.branchName}
    >
      {(phone) =>
        book.isError ? (
          <Failed what="The reports" onRetry={() => void book.refetch()} />
        ) : !book.data ? (
          <Skeleton rows={6} />
        ) : (
          <div className={phone ? "flex flex-col gap-kit-14" : "grid grid-cols-2 items-start gap-kit-20"}>
            <div className="flex flex-col gap-kit-14">
              {list(first, "Your reports", phone)}
              <Text variant="sup" tone="muted">Each report opens on its answer for today, with its own dates and a spreadsheet (CSV) to download.</Text>
            </div>
            <div className="flex flex-col gap-kit-14">
              {also.length ? list(also, "Also open to you", phone) : null}
              {role === "manager" ? (
                <div className="flex flex-wrap gap-kit-8">
                  <Button tone="text" onClick={() => void router.push("/manager/reports/runs")}>Reports made before</Button>
                </div>
              ) : null}
            </div>
          </div>
        )
      }
    </BackOfficeShell>
  );
}
