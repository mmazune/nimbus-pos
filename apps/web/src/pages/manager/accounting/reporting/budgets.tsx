import { BudgetsScreen } from "@/components/manager/accounting/reporting/BudgetsScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingBudgetsPage() {
  return (
    <ManagerShell>
      <BudgetsScreen />
    </ManagerShell>
  );
}
