import { SupervisorShell } from "@/components/supervisor/shell";
import { MeScreen } from "@/screens/me/MeScreen";

export default function SupervisorMePage() {
  return (
    <SupervisorShell bare>
      <MeScreen role="supervisor" />
    </SupervisorShell>
  );
}
