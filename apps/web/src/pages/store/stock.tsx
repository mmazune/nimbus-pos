import type { GetServerSideProps } from "next";

import { StoreShell } from "@/screens/store/StoreShell";
import { StockScreen } from "@/screens/store/StockScreen";

export const getServerSideProps: GetServerSideProps = async () => ({ props: {} });

export default function Page() {
  return (
    <StoreShell>
      <StockScreen />
    </StoreShell>
  );
}
