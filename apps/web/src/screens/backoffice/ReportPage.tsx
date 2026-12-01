import { useRouter } from "next/router";

import { WasteReportScreen } from "@/screens/manager/WasteReportScreen";

import { DayReportScreen } from "./DayReportScreen";
import { REPORT_ALIASES } from "./report-book";
import { ReportScreen } from "./ReportScreen";

/** One report by its key in the URL: the day report and the waste report have their own drawn screens. */
export function ReportPage() {
  const router = useRouter();
  const raw = typeof router.query.key === "string" ? router.query.key : "";
  const key = REPORT_ALIASES[raw] ?? raw;
  if (!router.isReady) return null;
  if (key === "day") return <DayReportScreen />;
  if (key === "waste") return <WasteReportScreen />;
  return <ReportScreen reportKey={key} />;
}
