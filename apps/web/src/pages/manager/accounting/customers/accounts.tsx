import { CustomersAccountsScreen } from "@/components/manager/accounting/customers/CustomersAccountsScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingCustomerAccountsPage() {
  return (
    <ManagerShell>
      <CustomersAccountsScreen />
    </ManagerShell>
  );
}
