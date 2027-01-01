import { JournalsScreen } from "@/components/manager/accounting/core/JournalsScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingJournalsPage() {
  return (
    <ManagerShell>
      <JournalsScreen />
    </ManagerShell>
  );
}
