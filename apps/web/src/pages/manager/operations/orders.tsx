import { ManagerOrdersScreen } from "@/components/manager/operations";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerOperationsOrdersPage() {
  return (
    <ManagerShell>
      <ManagerOrdersScreen />
    </ManagerShell>
  );
}
