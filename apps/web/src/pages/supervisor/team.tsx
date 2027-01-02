import { SupervisorShell } from "@/components/supervisor/shell";
import { TeamScreen } from "@/screens/team/TeamScreen";

/** Team (drawing Supervisor-Team) — who holds tables, what they sold, move tables. */
export default function SupervisorTeamPage() {
  return (
    <SupervisorShell bare>
      <TeamScreen />
    </SupervisorShell>
  );
}
