import { AgedReceivableScreen } from "@/components/manager/accounting/reporting/AgedReceivableScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingAgedReceivablePage() {
  return (
    <ManagerShell>
      <AgedReceivableScreen />
    </ManagerShell>
  );
}
