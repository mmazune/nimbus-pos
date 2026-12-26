import type { GetServerSideProps } from "next";

import { StoreShell } from "@/screens/store/StoreShell";
import { CountScreen } from "@/screens/store/CountScreen";

export const getServerSideProps: GetServerSideProps = async () => ({ props: {} });

export default function Page() {
  return (
    <StoreShell>
      <CountScreen />
    </StoreShell>
  );
}
