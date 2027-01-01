import { CashierShell } from "@/components/cashier/shell";
import { ReceiptsScreen } from "@/screens/receipts/ReceiptsScreen";

export default function CashierReceiptsPage() {
  return (
    <CashierShell bare>
      <ReceiptsScreen />
    </CashierShell>
  );
}
