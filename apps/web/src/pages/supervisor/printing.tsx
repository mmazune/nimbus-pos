import type { GetServerSideProps } from "next";

import { SupervisorShell } from "@/components/supervisor/shell";
import { PrintQueueScreen } from "@/screens/printing/PrintQueueScreen";

export const getServerSideProps: GetServerSideProps = async () => ({
  props: {},
});

/** T14 phase 3: the print queue of each station (reached from Me). */
export default function SupervisorPrintingPage() {
  return (
    <SupervisorShell bare>
      <PrintQueueScreen />
    </SupervisorShell>
  );
}
