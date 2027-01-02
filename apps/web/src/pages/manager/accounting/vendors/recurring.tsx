import { VendorsRecurringScreen } from "@/components/manager/accounting/vendors/VendorsRecurringScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingVendorRecurringPage() {
  return (
    <ManagerShell>
      <VendorsRecurringScreen />
    </ManagerShell>
  );
}
