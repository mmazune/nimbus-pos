import { useRouter } from "next/router";

import { StaffScreen } from "@/screens/manager/StaffScreen";

/** A person (drawings Manager-Person, Manager-Person-Phone). */
export default function ManagerPersonPage() {
  const { query } = useRouter();
  return typeof query.id === "string" ? <StaffScreen key={query.id} personId={query.id} /> : null;
}
