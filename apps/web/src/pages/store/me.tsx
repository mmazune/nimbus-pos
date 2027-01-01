import { MeScreen } from "@/screens/me/MeScreen";
import { StoreShell } from "@/screens/store/StoreShell";

export default function Page() {
  return (
    <StoreShell>
      <MeScreen role="storeKeeper" />
    </StoreShell>
  );
}
