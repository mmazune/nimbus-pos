import { SupervisorShell } from "@/components/supervisor/shell";
import { ReservationsScreen } from "@/screens/reservations/ReservationsScreen";

/**
 * The kit Reservations screen (drawing Reservations-Supervisor)
 * replaces the Prompt 4B workspace page. Same endpoints, same transitions.
 */
export default function SupervisorReservationsPage() {
  return (
    <SupervisorShell bare>
      <ReservationsScreen role="supervisor" />
    </SupervisorShell>
  );
}
