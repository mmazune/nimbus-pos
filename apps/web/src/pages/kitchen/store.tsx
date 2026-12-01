import type { GetServerSideProps } from "next";

import { KitchenShell } from "@/components/kitchen/KitchenShell";
import { KitchenStoreScreen } from "@/screens/store/KitchenStoreScreen";

export const getServerSideProps: GetServerSideProps = async () => ({ props: {} });

export default function Page() {
  return (
    <KitchenShell>
      <KitchenStoreScreen />
    </KitchenShell>
  );
}
