import { VendorsPaymentsScreen } from "@/components/manager/accounting/vendors/VendorsPaymentsScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingVendorPaymentsPage() {
  return (
    <ManagerShell>
      <VendorsPaymentsScreen />
    </ManagerShell>
  );
}
