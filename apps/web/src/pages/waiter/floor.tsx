import { WaiterFloorScreen } from "@/components/waiter/floor";
import { WaiterShell } from "@/components/waiter/shell";

export default function WaiterFloorPage() {
  return (
    <WaiterShell bare>
      <WaiterFloorScreen />
    </WaiterShell>
  );
}
