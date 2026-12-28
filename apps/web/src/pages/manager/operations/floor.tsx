import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { ManagerFloorScreen } from "@/screens/manager/ManagerFloorScreen";

/** The manager's floor and order screen (the Floor, the order screen, drawing Order-Laptop) under the back-office bar. */
export default function ManagerFloorPage() {
  return (
    <BackOfficeShell role="manager" laptopKey="floor" phoneKey="floor" panel={{ title: "Floor" }} phoneTitle="Floor">
      {() => <ManagerFloorScreen />}
    </BackOfficeShell>
  );
}
