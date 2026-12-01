import { useRouter } from "next/router";
import { useMemo } from "react";

import { Card, Pill, Row, RowGroup, Text } from "@/components/kit";
import { DataTable, ShareRow, StatRow } from "@/components/kit/laptop";
import { useBranchesToday, type BranchToday } from "@/lib/backoffice/branches";
import { figure, toCents, ugx } from "@/lib/backoffice/money";
import { clock, waited } from "@/lib/backoffice/time";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Empty, Failed, NeedsYou, Skeleton, type Need } from "@/screens/backoffice/parts";

/** What needs the owner, across branches: approvals waiting, stock below minimum, sold out. */
function ownerNeeds(rows: readonly BranchToday[], go: (path: string) => void): Need[] {
  const out: Need[] = [];
  for (const r of rows) {
    const w = r.waiting?.data ?? [];
    if (w.length) {
      out.push({
        key: `w-${r.branch.id}`,
        icon: "approvals",
        title: `${r.branch.name}: ${w.length} approval${w.length === 1 ? "" : "s"} waiting`,
        line: `The oldest has waited ${waited(Math.max(...w.map((x) => x.waitingSeconds ?? 0)))}`,
        onClick: () => go(`/owner/branches/${r.branch.id}`),
      });
    }
    const low = r.toBuy?.lines.length ?? 0;
    if (low) out.push({ key: `l-${r.branch.id}`, icon: "stock", title: `${r.branch.name}: ${low} item${low === 1 ? "" : "s"} below minimum`, line: "On the To buy list", onClick: () => go(`/owner/branches/${r.branch.id}`) });
    const sold = (r.soldOut?.items ?? []).filter((i) => i.availability.state === "SOLD_OUT");
    if (sold.length) out.push({ key: `s-${r.branch.id}`, icon: "soldOut", title: `${r.branch.name}: ${sold.length} sold out`, line: sold.slice(0, 2).map((i) => i.name).join(", "), onClick: () => go(`/owner/branches/${r.branch.id}`) });
  }
  return out;
}

function totals(rows: readonly BranchToday[]) {
  let sales = 0n;
  let bills = 0;
  let open = 0;
  for (const r of rows) {
    sales += toCents(r.dash?.today.grossSales);
    bills += r.dash?.today.orderCount ?? 0;
    open += r.dash?.openOrders ?? 0;
  }
  return { sales, bills, open };
}

/** Owner · Today (drawing Owner-Phone-Today; on a laptop the same, wider). Voids per branch have no endpoint yet (T9). */
export function OwnerTodayScreen() {
  const router = useRouter();
  const t = useBranchesToday();
  const sum = totals(t.rows);
  const asAt = clock(t.rows.find((r) => r.dash)?.dash?.calculatedAt);
  const needs = useMemo(() => ownerNeeds(t.rows, (p) => void router.push(p)), [t.rows, router]);
  const n = t.rows.length;
  const max = t.rows.reduce((m, r) => (toCents(r.dash?.today.grossSales) > m ? toCents(r.dash?.today.grossSales) : m), 1n);
  const branchRows = (
    <Card label="Branches">
      <RowGroup>
        {t.rows.map((r) => (
          <ShareRow
            key={r.branch.id}
            title={r.branch.name}
            line={`${r.dash?.today.orderCount ?? 0} bills · ${r.dash?.openOrders ?? 0} open`}
            value={r.dash ? figure(toCents(r.dash.today.grossSales)) : "…"}
            share={Number((toCents(r.dash?.today.grossSales) * 100n) / max)}
            onClick={() => void router.push(`/owner/branches/${r.branch.id}`)}
          />
        ))}
      </RowGroup>
    </Card>
  );
  return (
    <BackOfficeShell
      role="owner"
      laptopKey="today"
      phoneKey="today"
      panel={{ title: "Today", meta: `${n === 1 ? "1 branch" : `All ${n} branches`}${asAt ? ` · as at ${asAt}` : ""}` }}
      phoneSummary={`${n === 1 ? "1 branch" : `All ${n} branches`}${asAt ? ` · as at ${asAt}` : ""}`}
    >
      {(phone) =>
        t.list.isError ? (
          <Failed what="Your branches" onRetry={t.refetch} />
        ) : !t.list.data || t.rows.some((r) => r.loading && !r.dash) ? (
          <Skeleton rows={4} />
        ) : phone ? (
          <>
            <Card label="Sales today" padding="roomy">
              <Text variant="cap" tone="muted">Sales today</Text>
              <Text variant="titleLg" as="p">{ugx(sum.sales)}</Text>
              <Text variant="sup" tone="muted">{`${sum.bills} bills · ${sum.open} open now`}</Text>
            </Card>
            {branchRows}
            <NeedsYou needs={needs} phone quiet="Nothing needs you at any branch." />
          </>
        ) : (
          <div className="grid grid-cols-3 items-start gap-kit-20">
            <div className="col-span-2 flex flex-col gap-kit-20">
              <StatRow
                label="All branches"
                stats={[
                  { key: "sales", label: "Sales today", value: ugx(sum.sales), line: `${sum.bills} bills paid` },
                  { key: "open", label: "Open now", value: `${sum.open} bills`, line: n === 1 ? "1 branch" : `${n} branches` },
                ]}
              />
              {branchRows}
            </div>
            <NeedsYou needs={needs} phone={false} quiet="Nothing needs you at any branch." />
          </div>
        )
      }
    </BackOfficeShell>
  );
}

/** Owner · Branches (drawings Owner-Branches, Owner-Branches-Phone). */
export function OwnerBranchesScreen() {
  const router = useRouter();
  const t = useBranchesToday();
  const q = typeof router.query.q === "string" ? router.query.q.toLowerCase() : "";
  const rows = t.rows.filter((r) => !q || r.branch.name.toLowerCase().includes(q));
  return (
    <BackOfficeShell role="owner" laptopKey="branches" phoneKey="branches" panel={{ title: "Branches", meta: `${rows.length} open today` }} phoneSummary={`${rows.length} branches`}>
      {(phone) =>
        t.list.isError ? (
          <Failed what="Your branches" onRetry={t.refetch} />
        ) : !t.list.data ? (
          <Skeleton rows={3} />
        ) : phone ? (
          <Card label="Branches">
            <RowGroup>
              {rows.map((r) => (
                <Row
                  key={r.branch.id}
                  title={r.branch.name}
                  line={`${r.dash?.today.orderCount ?? 0} bills · ${r.dash?.openOrders ?? 0} open · ${r.waiting?.total ?? 0} waiting`}
                  trailing={<Text variant="body" strong nowrap>{r.dash ? figure(toCents(r.dash.today.grossSales)) : "…"}</Text>}
                  chevron
                  onClick={() => void router.push(`/owner/branches/${r.branch.id}`)}
                />
              ))}
            </RowGroup>
          </Card>
        ) : (
          <DataTable
            label="Branches today"
            onOpen={(id) => void router.push(`/owner/branches/${id}`)}
            columns={[
              { key: "name", label: "Branch", span: 3, strong: true },
              { key: "sales", label: "Sales today, UGX", span: 2, align: "end" },
              { key: "bills", label: "Bills paid", span: 2, align: "end" },
              { key: "open", label: "Open now", span: 2, align: "end" },
              { key: "needs", label: "Needs you", span: 3 },
            ]}
            rows={rows.map((r) => {
              const w = r.waiting?.total ?? 0;
              const low = r.toBuy?.lines.length ?? 0;
              return {
                id: r.branch.id,
                label: r.branch.name,
                cells: {
                  name: r.branch.name,
                  sales: r.dash ? figure(toCents(r.dash.today.grossSales)) : "…",
                  bills: String(r.dash?.today.orderCount ?? "…"),
                  open: String(r.dash?.openOrders ?? "…"),
                  needs: w || low ? <Pill tone="amber">{[w ? `${w} waiting` : "", low ? `${low} to buy` : ""].filter(Boolean).join(" · ")}</Pill> : <Pill tone="green">Nothing</Pill>,
                },
              };
            })}
          />
        )
      }
    </BackOfficeShell>
  );
}

/** Owner · one branch (drawings Owner-Branch, Owner-Branch-Phone). "This week" and "who is on" have no endpoint for the owner yet (T9). */
export function OwnerBranchScreen({ branchId }: { branchId: string }) {
  const router = useRouter();
  const t = useBranchesToday();
  const r = t.rows.find((x) => x.branch.id === branchId);
  const needs = useMemo(() => (r ? ownerNeeds([r], (p) => void router.push(p)).map((n) => ({ ...n, title: n.title.replace(`${r.branch.name}: `, ""), onClick: n.icon === "approvals" ? () => void router.push("/manager/approvals") : undefined })) : []), [r, router]);
  const name = r?.branch.name ?? "Branch";
  return (
    <BackOfficeShell
      role="owner"
      laptopKey="branches"
      phoneKey="branches"
      panel={{ trail: [{ label: "Branches", onClick: () => void router.push("/owner/branches") }], title: name, meta: r?.dash ? `as at ${clock(r.dash.calculatedAt)}` : undefined }}
      phoneTitle={name}
      onPhoneBack={() => void router.push("/owner/branches")}
    >
      {(phone) =>
        !t.list.data ? (
          <Skeleton rows={4} />
        ) : !r ? (
          <Card label="Not found"><Empty icon="branch" line="This branch is not one of yours." /></Card>
        ) : (
          <div className={phone ? "flex flex-col gap-kit-14" : "grid grid-cols-3 items-start gap-kit-20"}>
            <div className={phone ? "flex flex-col gap-kit-14" : "col-span-2 flex flex-col gap-kit-20"}>
              <StatRow
                label="Today"
                stats={[
                  { key: "sales", label: "Sales today", value: ugx(r.dash?.today.grossSales), line: `${r.dash?.today.orderCount ?? 0} bills paid` },
                  { key: "open", label: "Open now", value: `${r.dash?.openOrders ?? 0} bills` },
                  { key: "avg", label: "Average bill", value: ugx(r.dash?.today.avgOrderValue) },
                ]}
              />
            </div>
            <NeedsYou needs={needs} phone={phone} quiet="Nothing needs you here." />
          </div>
        )
      }
    </BackOfficeShell>
  );
}

/** Owner · Alerts: the same "needs you" list as Today, one row each; alert rows and their climbing are E10. */
export function OwnerAlertsScreen() {
  const router = useRouter();
  const t = useBranchesToday();
  const needs = useMemo(() => ownerNeeds(t.rows, (p) => void router.push(p)), [t.rows, router]);
  return (
    <BackOfficeShell role="owner" laptopKey="alerts" phoneKey="alerts" panel={{ title: "Alerts", meta: `${needs.length} need you` }} phoneSummary={`${needs.length} need you`}>
      {(phone) => (!t.list.data ? <Skeleton rows={3} /> : <NeedsYou needs={needs} phone={phone} quiet="Nothing needs you at any branch." />)}
    </BackOfficeShell>
  );
}

