import { SupervisorFloorScreen } from "@/components/supervisor/floor/SupervisorFloorScreen";
import { SupervisorShell } from "@/components/supervisor/shell";

export default function SupervisorFloorPage() {
  return (
    <SupervisorShell bare>
      <SupervisorFloorScreen />
    </SupervisorShell>
  );
}
