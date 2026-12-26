import type { GetServerSideProps } from "next";

import { StoreShell } from "@/screens/store/StoreShell";
import { RequestsScreen } from "@/screens/store/RequestsScreen";

export const getServerSideProps: GetServerSideProps = async () => ({ props: {} });

export default function Page() {
  return (
    <StoreShell>
      <RequestsScreen />
    </StoreShell>
  );
}
