import { useRouter } from "next/router";
import { useEffect, useMemo, type ReactNode } from "react";

import { Button, HeaderBand, TabBar, Text, type HeaderAction } from "@/components/kit";
import { AppBar, ControlPanel, type ControlPanelProps } from "@/components/kit/laptop";
import { OperationalIdleLogoutHandler } from "@/components/pos-shell/OperationalIdleLogoutHandler";
import { phoneSections } from "@/components/kit/sections";
import { useAlertCounts } from "@/lib/backoffice/alerts";
import { useBoQuery } from "@/lib/backoffice/api";
import { TODAY_PATH, type BackOfficeRole } from "@/lib/backoffice/role";
import { useBackOffice } from "@/lib/backoffice/session";

import { ALERTS_PATH, LAPTOP_BAR, MORE_PATH, SEARCH_PATH } from "./bars";
import { usePhone } from "./usePhone";

export type BackOfficeShellProps = {
  /** Who this screen is for. Others see a plain way to their own Today. */
  role: BackOfficeRole | readonly BackOfficeRole[];
  /** The current word in the laptop bar and the current section in the phone bar. */
  laptopKey?: string;
  phoneKey?: string;
  /** The laptop control panel row. */
  panel: ControlPanelProps;
  /** The phone header band: the title, one line, a back button on a record. */
  phoneTitle?: string;
  phoneSummary?: string;
  onPhoneBack?: () => void;
  phoneActions?: readonly [HeaderAction] | readonly [HeaderAction, HeaderAction];
  /** A record on a phone swaps the bar for its own actions. */
  phoneFooter?: ReactNode;
  children: (phone: boolean) => ReactNode;
};

type Waiting = { total: number };

/**
 * The back office's frame (R13): on a laptop the top bar and the control panel
 * row; under 640 px the header band and the role's bottom bar from the drawings
 * Manager-Phone-Today, Owner-Phone-Today and Accountant-Phone-Costs.
 */
export function BackOfficeShell(props: BackOfficeShellProps) {
  const s = useBackOffice();
  const router = useRouter();
  const phone = usePhone();
  const roleKey = typeof props.role === "string" ? props.role : props.role.join(",");
  const roles = useMemo<readonly BackOfficeRole[]>(() => roleKey.split(",") as BackOfficeRole[], [roleKey]);
  const role = s.role && roles.includes(s.role) ? s.role : null;
  const answers = s.role === "manager" || s.role === "owner";
  const waiting = useBoQuery<Waiting>(["approvals", "waiting"], role && answers ? "/api/approval-requests?scope=waiting" : null, {
    refetchMs: 30_000,
  });
  // The alert engine's badges (T9 phase 2): open alerts for this person, by the section they belong to.
  const alerts = useAlertCounts(Boolean(role));

  useEffect(() => {
    if (!s.ready || s.signedIn) return;
    const next = roles.includes("manager") && roles.length === 1 ? "/login" : "/owner/sign-in";
    void router.replace(next);
  }, [s.ready, s.signedIn, roles, router]);

  if (!s.ready || !s.signedIn || phone === null) {
    return <main className="min-h-screen bg-kit-canvas font-kit" aria-busy="true" />;
  }

  if (!role) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-kit-canvas p-kit-24 font-kit">
        <div className="flex max-w-md flex-col items-start gap-kit-16 rounded-kit-card bg-kit-card p-kit-24 shadow-kit-raised">
          <Text variant="h" as="h1">This page belongs to another role</Text>
          <Text variant="body" tone="muted">Your own screens are one tap away.</Text>
          {s.role ? (
            <Button tone="filled" onClick={() => void router.push(TODAY_PATH[s.role as BackOfficeRole])}>Open my Today</Button>
          ) : (
            <Button tone="filled" onClick={() => void router.push("/login")}>Open my screens</Button>
          )}
        </div>
      </main>
    );
  }

  const count = waiting.data?.total ?? 0;
  const open = alerts.data?.open ?? 0;
  const floorOpen = alerts.data?.bySection?.Floor?.open ?? 0;
  if (phone) {
    const all: Record<string, number> =
      role === "manager"
        ? { today: open, floor: floorOpen, approvals: count }
        : role === "owner"
          ? { today: open, alerts: open }
          : { today: open };
    const counts = Object.values(all).some(Boolean) ? Object.fromEntries(Object.entries(all).filter(([, v]) => v > 0)) : undefined;
    return (
      <div className="flex min-h-screen flex-col bg-kit-canvas font-kit">
        <HeaderBand
          title={props.phoneTitle ?? props.panel.title}
          summary={props.phoneSummary ?? props.panel.meta}
          onBack={props.onPhoneBack}
          actions={props.phoneActions}
        />
        <main className="flex min-w-0 flex-1 flex-col gap-kit-14 px-kit-16 pb-kit-24 pt-kit-16">{props.children(true)}</main>
        <div className="sticky bottom-kit-0 z-10">
          {props.phoneFooter ?? <TabBar sections={phoneSections[role]} currentKey={props.phoneKey ?? ""} counts={counts} />}
        </div>
        <OperationalIdleLogoutHandler />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-kit-canvas font-kit">
      <AppBar
        homeHref={TODAY_PATH[role]}
        items={LAPTOP_BAR[role]}
        currentKey={props.laptopKey}
        branchName={s.branchName}
        initials={s.initials}
        personName={s.name}
        searchHref={SEARCH_PATH[role]}
        alertsHref={ALERTS_PATH[role]}
        alertsCount={open}
        accountHref={MORE_PATH[role]}
      />
      <ControlPanel {...props.panel} />
      <main className="flex min-w-0 flex-1 flex-col gap-kit-20 px-kit-32 pb-kit-32 pt-kit-20">{props.children(false)}</main>
      <OperationalIdleLogoutHandler />
    </div>
  );
}
