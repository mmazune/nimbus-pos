import type { GetServerSideProps } from "next";

import { MeScreen } from "@/screens/me/MeScreen";
import { StoreShell } from "@/screens/store/StoreShell";

export const getServerSideProps: GetServerSideProps = async () => ({ props: {} });

export default function Page() {
  return (
    <StoreShell>
      <MeScreen role="storeKeeper" />
    </StoreShell>
  );
}
