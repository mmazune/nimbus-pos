import { CashierShell } from "@/components/cashier/shell";
import { MeScreen } from "@/screens/me/MeScreen";

export default function CashierMePage() {
  return (
    <CashierShell bare>
      <MeScreen role="cashier" />
    </CashierShell>
  );
}
