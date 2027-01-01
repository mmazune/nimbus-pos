import { CustomersInvoicesScreen } from "@/components/manager/accounting/customers/CustomersInvoicesScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingCustomerInvoicesPage() {
  return (
    <ManagerShell>
      <CustomersInvoicesScreen />
    </ManagerShell>
  );
}
