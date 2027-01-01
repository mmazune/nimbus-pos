import { DemandCalendarScreen } from "@/components/manager/accounting/reporting/DemandCalendarScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingDemandCalendarPage() {
  return (
    <ManagerShell>
      <DemandCalendarScreen />
    </ManagerShell>
  );
}
