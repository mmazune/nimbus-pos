import { CashierShell } from "@/components/cashier/shell";
import { TillScreen } from "@/screens/till/TillScreen";

export default function CashierTillPage() {
  return (
    <CashierShell bare>
      <TillScreen />
    </CashierShell>
  );
}
