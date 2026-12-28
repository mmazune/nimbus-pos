import type { GetServerSideProps } from "next";

import { SupervisorShell } from "@/components/supervisor/shell";
import { TeamScreen } from "@/screens/team/TeamScreen";

export const getServerSideProps: GetServerSideProps = async () => ({
  props: {},
});

/** T8 phase 6: Team (drawing Supervisor-Team) — who holds tables, what they sold, move tables. */
export default function SupervisorTeamPage() {
  return (
    <SupervisorShell bare>
      <TeamScreen />
    </SupervisorShell>
  );
}
