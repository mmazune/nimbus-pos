/**
 * The store keeper's terminal: Requests · Stock · Receive · Count · Me (R9). A store
 * keeper signs in with a PIN and lands on Requests; a manager may open it too.
 */
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/router";
import { useEffect, type ReactNode } from "react";

import { Button, Card, Text } from "@/components/kit";
import { TouchShell } from "@/components/pos-shell/TouchShell";
import { useAuth } from "@/lib/auth/AuthProvider";
import { isStoreKeeper } from "@/lib/auth/landing";

import { listRequests } from "./stock-data";
import { live } from "@/lib/api/live";

export function StoreShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { accessToken, branchId, isAuthenticated, isLoading, isManager, user, clearSession } = useAuth();
  useEffect(() => {
    if (!isLoading && (!accessToken || !isAuthenticated)) void router.replace("/lock");
  }, [accessToken, isAuthenticated, isLoading, router]);
  const allowed = isStoreKeeper(user) || isManager;
  const waiting = useQuery({
    queryKey: ["store", "requests", branchId, "REQUESTED"],
    enabled: Boolean(accessToken && branchId && allowed),
    queryFn: () => listRequests({ token: accessToken as string, branchId: branchId as string }, { status: "REQUESTED" }),
    ...live(5_000), // As often as the alerts
  });
  if (isLoading || !accessToken || !isAuthenticated) return null;
  if (!allowed) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-kit-canvas p-kit-32 font-kit">
        <Card padding="roomy" label="Store keeper only">
          <div className="flex flex-col items-start gap-kit-12">
            <Text variant="h">The store keeper’s screen</Text>
            <Text variant="body" tone="muted">Sign in with a store keeper’s PIN to use it.</Text>
            <Button tone="tonal" onClick={() => { clearSession(); void router.replace("/lock"); }}>Back to sign in</Button>
          </div>
        </Card>
      </main>
    );
  }
  const n = waiting.data?.length ?? 0;
  return (
    <TouchShell role="storeKeeper" counts={n ? { requests: n } : undefined}>
      {children}
    </TouchShell>
  );
}
