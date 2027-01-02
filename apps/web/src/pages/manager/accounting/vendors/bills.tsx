import { VendorsBillsScreen } from "@/components/manager/accounting/vendors/VendorsBillsScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingVendorBillsPage() {
  return (
    <ManagerShell>
      <VendorsBillsScreen />
    </ManagerShell>
  );
}
