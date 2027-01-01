import { WaiterShell } from "@/components/waiter/shell";
import { ReservationsScreen } from "@/screens/reservations/ReservationsScreen";

export default function WaiterReservationsPage() {
  return (
    <WaiterShell bare>
      <ReservationsScreen role="waiter" />
    </WaiterShell>
  );
}
