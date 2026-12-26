import type { GetServerSideProps } from "next";

import { StoreShell } from "@/screens/store/StoreShell";
import { ReceiveScreen } from "@/screens/store/ReceiveScreen";

export const getServerSideProps: GetServerSideProps = async () => ({ props: {} });

export default function Page() {
  return (
    <StoreShell>
      <ReceiveScreen />
    </StoreShell>
  );
}
