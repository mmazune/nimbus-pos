import { StoreShell } from "@/screens/store/StoreShell";
import { RequestsScreen } from "@/screens/store/RequestsScreen";

export default function Page() {
  return (
    <StoreShell>
      <RequestsScreen />
    </StoreShell>
  );
}
