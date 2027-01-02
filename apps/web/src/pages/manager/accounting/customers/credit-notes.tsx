import { CustomersCreditNotesScreen } from "@/components/manager/accounting/customers/CustomersCreditNotesScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingCustomerCreditNotesPage() {
  return (
    <ManagerShell>
      <CustomersCreditNotesScreen />
    </ManagerShell>
  );
}
