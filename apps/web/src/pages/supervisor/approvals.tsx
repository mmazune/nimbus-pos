import { SupervisorShell } from "@/components/supervisor/shell";
import { ApprovalsScreen } from "@/screens/approvals/ApprovalsScreen";

/**
 * The kit Approvals screen (drawing Supervisor-Approvals) on the
 * 5A approvals contract and each domain's own decision route.
 */
export default function SupervisorApprovalsPage() {
  return (
    <SupervisorShell bare>
      <ApprovalsScreen />
    </SupervisorShell>
  );
}
