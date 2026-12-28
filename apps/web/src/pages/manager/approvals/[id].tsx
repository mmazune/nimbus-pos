import { useRouter } from "next/router";

import { ManagerApprovalsScreen } from "@/screens/manager/ApprovalsScreen";

/** One request (drawing Manager-Phone-Approve). */
export default function ManagerApprovalPage() {
  const { query } = useRouter();
  const id = typeof query.id === "string" ? query.id : undefined;
  return id ? <ManagerApprovalsScreen key={id} recordId={id} /> : null;
}
