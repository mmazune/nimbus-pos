import { PeriodCloseRunsScreen } from "@/components/manager/accounting/closing/PeriodCloseRunsScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingPeriodCloseRunsPage() {
  return (
    <ManagerShell>
      <PeriodCloseRunsScreen />
    </ManagerShell>
  );
}
