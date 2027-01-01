import { VendorsSuppliersScreen } from "@/components/manager/accounting/vendors/VendorsSuppliersScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingVendorSuppliersPage() {
  return (
    <ManagerShell>
      <VendorsSuppliersScreen />
    </ManagerShell>
  );
}
