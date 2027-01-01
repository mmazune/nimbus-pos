import { ChartOfAccountsScreen } from "@/components/manager/accounting/configuration/ChartOfAccountsScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingChartOfAccountsPage() {
  return (
    <ManagerShell>
      <ChartOfAccountsScreen />
    </ManagerShell>
  );
}
