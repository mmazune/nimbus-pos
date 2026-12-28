import { useRouter } from "next/router";

import { Card, Row, RowGroup, Text } from "@/components/kit";
import type { OperationalIconName } from "@/components/pos-shell/role-icons";
import { useAuth } from "@/lib/auth/AuthProvider";
import { ACCOUNTING_MENU } from "@/lib/accounting/menu";
import type { BackOfficeRole } from "@/lib/backoffice/role";
import { useBackOffice } from "@/lib/backoffice/session";

import { BackOfficeShell } from "./BackOfficeShell";

type Place = { title: string; line: string; href: string; icon: OperationalIconName };
type Group = { label: string; places: readonly Place[] };

/** Every place the bars do not hold, per role, so nothing is lost (skill §5A.3, R13). */
const MORE: Record<BackOfficeRole, readonly Group[]> = {
  manager: [
    {
      label: "Today",
      places: [
        { title: "Today", line: "Sales so far and what needs you", href: "/manager/overview", icon: "today" },
        { title: "Approvals", line: "Requests waiting for a manager", href: "/manager/approvals", icon: "approvals" },
        { title: "Reports", line: "Sales, stock and voids", href: "/manager/reports", icon: "reportsChart" },
        { title: "Menu", line: "Items, prices, recipes and what is sold out", href: "/manager/menu", icon: "operations" },
        { title: "Staff", line: "People, roles and PINs", href: "/manager/staff/directory", icon: "staff" },
      ],
    },
    {
      label: "Stock",
      places: [
        { title: "Stock on hand", line: "What each store holds and what it is worth", href: "/manager/stock", icon: "stock" },
        { title: "To buy", line: "Below minimum, with an order to fill", href: "/manager/stock/to-buy", icon: "purchases" },
        { title: "Receive a delivery", line: "Line by line, with its price", href: "/manager/stock/receive", icon: "receive" },
        { title: "Counts", line: "Count a store; a big difference needs your note", href: "/manager/stock/count", icon: "count" },
        { title: "Stores", line: "Main store, point stores, which station takes from which", href: "/manager/stock/stores", icon: "store" },
        { title: "Item costs", line: "What each ingredient and bottle costs", href: "/accounting/costs", icon: "revenue" },
      ],
    },
    {
      label: "Floor and people",
      places: [
        { title: "Areas and tables", line: "Add tables, put away, change seats", href: "/manager/settings/floor", icon: "table" },
        { title: "Settings", line: "Limits, stations and late times", href: "/manager/settings", icon: "settings" },
        { title: "Orders", line: "Every order today, open and closed", href: "/manager/operations/orders", icon: "operations" },
        { title: "Bookings", line: "Today and coming up", href: "/manager/operations/reservations", icon: "reservations" },
        { title: "Leave", line: "Requests to review", href: "/manager/staff/leave", icon: "time" },
        { title: "Shift swaps", line: "Requests to answer", href: "/manager/staff/shift-swaps", icon: "staff" },
        { title: "Invite a manager or accountant", line: "By email", href: "/manager/staff/invitations", icon: "plus" },
      ],
    },
    ...ACCOUNTING_MENU.map((g) => ({
      label: g.heading ? `Books · ${g.heading}` : "Books",
      places: g.items
        .filter((i): i is typeof i & { available: true; href: string } => i.available)
        .map((i) => ({ title: i.label, line: g.heading ?? "Accounting", href: i.href, icon: "accounting" as OperationalIconName })),
    })).filter((g) => g.places.length > 0),
  ],
  owner: [
    {
      label: "Owner",
      places: [
        { title: "Today", line: "Every branch so far today", href: "/owner/today", icon: "today" },
        { title: "Branches", line: "One branch at a time", href: "/owner/branches", icon: "branch" },
        { title: "Alerts", line: "What needs the owner", href: "/owner/alerts", icon: "alerts" },
        { title: "Reports", line: "Sales and stock", href: "/owner/reports", icon: "reportsChart" },
      ],
    },
    {
      // J1 (D22): what only the Owner may open on a till, an accountant's password, starts here.
      label: "People",
      places: [
        { title: "Staff", line: "People, roles, PINs and password resets", href: "/manager/staff/directory", icon: "staff" },
        { title: "Invite a manager or accountant", line: "By email; opened on the till", href: "/manager/staff/invitations", icon: "plus" },
      ],
    },
  ],
  accountant: [
    {
      label: "Books",
      places: [
        { title: "Today", line: "Costs to set and costs that changed", href: "/accounting/today", icon: "today" },
        { title: "Item costs", line: "What each ingredient and bottle costs", href: "/accounting/costs", icon: "revenue" },
        { title: "Stock value", line: "By store", href: "/accounting/stock-value", icon: "stock" },
        { title: "Purchases", line: "Deliveries and their prices", href: "/accounting/purchases", icon: "purchases" },
        { title: "Reports", line: "Stock and costs", href: "/accounting/reports", icon: "reportsChart" },
      ],
    },
  ],
};

export function MoreScreen({ role }: { role: BackOfficeRole }) {
  const router = useRouter();
  const auth = useAuth();
  const s = useBackOffice();
  return (
    <BackOfficeShell role={role} laptopKey="more" phoneKey="more" panel={{ title: "More", meta: s.name }} phoneSummary={`${s.name} · ${s.branchName}`}>
      {(phone) => (
        <div className={phone ? "flex flex-col gap-kit-14" : "grid grid-cols-2 items-start gap-kit-20"}>
          {MORE[role].map((g) => (
            <Card key={g.label} label={g.label} size={phone ? "touch" : "laptop"}>
              <div className="px-kit-16 pt-kit-16">
                <Text variant="cap" tone="muted" as="h2">{g.label}</Text>
              </div>
              <RowGroup>
                {g.places.map((p) => (
                  <Row key={p.href} title={p.title} line={p.line} icon={p.icon} chevron onClick={() => void router.push(p.href)} />
                ))}
              </RowGroup>
            </Card>
          ))}
          <Card label="Account" size={phone ? "touch" : "laptop"}>
            <RowGroup>
              <Row
                title="Sign out"
                line={`${s.name} · ${s.branchName}`}
                icon="logout"
                onClick={() => {
                  void auth.logout().then(() => window.location.replace(role === "manager" ? "/login" : "/owner/sign-in"));
                }}
              />
            </RowGroup>
          </Card>
        </div>
      )}
    </BackOfficeShell>
  );
}
