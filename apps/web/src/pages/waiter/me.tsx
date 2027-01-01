import { WaiterShell } from "@/components/waiter/shell";
import { MeScreen } from "@/screens/me/MeScreen";

export default function WaiterMePage() {
  return (
    <WaiterShell bare>
      <MeScreen role="waiter" />
    </WaiterShell>
  );
}
