import { BankAccountsScreen } from "@/components/manager/accounting/bank/BankAccountsScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingBankAccountsPage() {
  return (
    <ManagerShell>
      <BankAccountsScreen />
    </ManagerShell>
  );
}
