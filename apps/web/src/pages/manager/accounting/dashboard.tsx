import { AccountingDashboard } from "@/components/manager/accounting";
import { ManagerShell } from "@/components/manager/shell";

/**
 * The Accounting module's landing surface — the seventh Manager
 * module, approved as OD-3 on.
 */
export default function ManagerAccountingDashboardPage() {
  return (
    <ManagerShell>
      <AccountingDashboard />
    </ManagerShell>
  );
}
