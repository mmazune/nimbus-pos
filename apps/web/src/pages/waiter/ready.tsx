import { WaiterShell } from "@/components/waiter/shell";
import { ReadyScreen } from "@/screens/ready/ReadyScreen";

export default function WaiterReadyPage() {
  return (
    <WaiterShell bare>
      <ReadyScreen />
    </WaiterShell>
  );
}
