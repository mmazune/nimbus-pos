import type { GetServerSideProps } from "next";

import { StoreShell } from "@/screens/store/StoreShell";
import { ToBuyScreen } from "@/screens/store/ToBuyScreen";

export const getServerSideProps: GetServerSideProps = async () => ({ props: {} });

export default function Page() {
  return (
    <StoreShell>
      <ToBuyScreen />
    </StoreShell>
  );
}
