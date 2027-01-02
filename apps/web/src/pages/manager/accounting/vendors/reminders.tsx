import { VendorsRemindersScreen } from "@/components/manager/accounting/vendors/VendorsRemindersScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingVendorRemindersPage() {
  return (
    <ManagerShell>
      <VendorsRemindersScreen />
    </ManagerShell>
  );
}
