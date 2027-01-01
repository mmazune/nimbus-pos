import { BankStatementsScreen } from "@/components/manager/accounting/bank/BankStatementsScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingBankStatementsPage() {
  return (
    <ManagerShell>
      <BankStatementsScreen />
    </ManagerShell>
  );
}
