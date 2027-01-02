import { AgedPayableScreen } from "@/components/manager/accounting/reporting/AgedPayableScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingAgedPayablePage() {
  return (
    <ManagerShell>
      <AgedPayableScreen />
    </ManagerShell>
  );
}
