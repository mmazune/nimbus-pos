import { useRouter } from "next/router";

import { OwnerBranchScreen } from "@/screens/owner/OwnerScreens";

export default function OwnerBranchPage() {
  const { query } = useRouter();
  return typeof query.id === "string" ? <OwnerBranchScreen branchId={query.id} /> : null;
}
