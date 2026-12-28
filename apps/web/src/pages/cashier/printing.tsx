import type { GetServerSideProps } from "next";

import { CashierShell } from "@/components/cashier/shell";
import { PrintQueueScreen } from "@/screens/printing/PrintQueueScreen";

export const getServerSideProps: GetServerSideProps = async () => ({
  props: {},
});

/** The print queue of each station (reached from Me). */
export default function CashierPrintingPage() {
  return (
    <CashierShell bare>
      <PrintQueueScreen />
    </CashierShell>
  );
}
