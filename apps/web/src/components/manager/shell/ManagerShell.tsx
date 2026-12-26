import { useRouter } from "next/router";
import type { ReactNode } from "react";

import { TabBar } from "@/components/kit";
import { AppBar } from "@/components/kit/laptop";
import { phoneSections } from "@/components/kit/sections";
import { OperationalIdleLogoutHandler } from "@/components/pos-shell/OperationalIdleLogoutHandler";
import { ManagerSessionGuard } from "@/components/manager/shell/ManagerSessionGuard";
import { ManagerBranchProvider } from "@/lib/manager/branch-context";
import { useBackOffice } from "@/lib/backoffice/session";
import { LAPTOP_BAR } from "@/screens/backoffice/bars";
import { usePhone } from "@/screens/backoffice/usePhone";

type ManagerShellProps = {
  children: ReactNode;
};

/** Which word of the bar a page sits under. */
function barKey(path: string): string {
  if (path.startsWith("/manager/staff")) return "staff";
  if (path.startsWith("/manager/stock")) return "stock";
  if (path.startsWith("/manager/menu")) return "menu";
  if (path.startsWith("/manager/operations/floor")) return "floor";
  return "more";
}

/**
 * The frame of the manager pages that are older than the back office
 * (accounting, orders, bookings, leave, shift swaps, invitations, past reports,
 * tax and currency). T10: they now sit under the same bar as the new screens
 * (laptop: the drawn top bar; phone: the drawn bottom bar), so the manager
 * never meets the August seven-menu bar again. Their content is unchanged.
 */
function ManagerShellFrame({ children }: ManagerShellProps) {
  const router = useRouter();
  const s = useBackOffice();
  const phone = usePhone();
  const key = barKey(router.pathname);
  if (phone) {
    return (
      <div className="flex min-h-screen flex-col bg-kit-canvas">
        <main className="min-w-0 flex-1 px-kit-16 pb-kit-24 pt-kit-16">{children}</main>
        <div className="sticky bottom-kit-0 z-10">
          <TabBar sections={phoneSections.manager} currentKey={key === "floor" ? "floor" : "more"} />
        </div>
        <OperationalIdleLogoutHandler />
      </div>
    );
  }
  return (
    <div className="flex min-h-screen flex-col bg-kit-canvas">
      <AppBar
        homeHref="/manager/overview"
        items={LAPTOP_BAR.manager}
        currentKey={key}
        branchName={s.branchName}
        initials={s.initials}
        personName={s.name}
        searchHref="/manager/menu"
        alertsHref="/manager/approvals"
        accountHref="/manager/more"
      />
      <main className="min-w-0 flex-1 px-kit-32 pb-kit-32 pt-kit-20">{children}</main>
      <OperationalIdleLogoutHandler />
    </div>
  );
}

export function ManagerShell({ children }: ManagerShellProps) {
  return (
    <ManagerBranchProvider>
      <ManagerSessionGuard>
        <ManagerShellFrame>{children}</ManagerShellFrame>
      </ManagerSessionGuard>
    </ManagerBranchProvider>
  );
}
