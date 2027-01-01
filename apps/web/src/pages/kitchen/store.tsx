import { KitchenShell } from "@/components/kitchen/KitchenShell";
import { KitchenStoreScreen } from "@/screens/store/KitchenStoreScreen";

export default function Page() {
  return (
    <KitchenShell>
      <KitchenStoreScreen />
    </KitchenShell>
  );
}
