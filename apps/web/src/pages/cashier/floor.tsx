import { CashierFloorScreen } from "@/components/cashier/floor";
import { CashierShell } from "@/components/cashier/shell";

export default function CashierFloorPage() {
  return (
    <CashierShell bare>
      <CashierFloorScreen />
    </CashierShell>
  );
}
