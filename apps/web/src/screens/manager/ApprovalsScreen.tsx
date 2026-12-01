import { useRouter } from "next/router";
import { useMemo, useState } from "react";

import { Banner, Button, Card, Pill, Row, RowGroup, Segmented, Text } from "@/components/kit";
import { Fact, SidePanel, TextInput } from "@/components/kit/laptop";
import { boError, useBoQuery, useBoWrite } from "@/lib/backoffice/api";
import { ugx } from "@/lib/backoffice/money";
import { useStaffNames } from "@/lib/backoffice/people";
import { clock, isToday, waited } from "@/lib/backoffice/time";
import type { ApprovalRequest, Page } from "@/lib/backoffice/types";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Empty, Failed, Skeleton } from "@/screens/backoffice/parts";

type View = "waiting" | "answered";

const KIND_TITLE: Record<string, string> = { TILL_VARIANCE: "Till difference", REFUND: "Refund" };
const APPROVE_WORD: Record<string, string> = { TILL_VARIANCE: "Approve the difference", REFUND: "Approve the refund" };

function str(v: unknown): string {
  return typeof v === "string" || typeof v === "number" ? String(v) : "";
}

function personName(p: ApprovalRequest["requestedBy"], fallback: string): string {
  if (!p) return fallback;
  if (p.displayName) return p.displayName;
  const l = (p.lastName || "").trim();
  return l ? `${p.firstName ?? ""} ${l[0]}.`.trim() : p.firstName || fallback;
}

/** What one request is about, in plain words, from its payload (T6: TILL_VARIANCE, REFUND). */
function facts(r: ApprovalRequest, asker: string): Array<[string, string]> {
  const p = (r.payload ?? {}) as Record<string, unknown>;
  const rows: Array<[string, string]> = [["Asked by", `${asker} · ${clock(r.requestedAt)}`]];
  if (r.kind === "TILL_VARIANCE") {
    if (p.tillCode) rows.push(["Till", str(p.tillCode)]);
    if (p.expectedCash) rows.push(["Expected in the drawer", ugx(str(p.expectedCash))]);
    if (p.countedCash) rows.push(["Counted", ugx(str(p.countedCash))]);
    if (r.amount) rows.push([r.amount.startsWith("-") ? "Short by" : "Over by", ugx(r.amount.replace("-", ""))]);
    if (p.limit) rows.push(["Limit", ugx(str(p.limit))]);
  } else {
    if (r.amount) rows.push(["Value", ugx(r.amount.replace("-", ""))]);
  }
  if (p.reason) rows.push(["Reason", str(p.reason)]);
  return rows;
}

/** One line for a request: "T10-73669 · short by UGX 20,000". Built from its fields, never by rewriting the server's sentence. */
function describe(r: ApprovalRequest): string {
  const p = (r.payload ?? {}) as Record<string, unknown>;
  const amount = r.amount ? ugx(r.amount.replace("-", "")) : "";
  if (r.kind === "TILL_VARIANCE") {
    const dir = r.amount?.startsWith("-") ? "short by" : "over by";
    return [str(p.tillCode) ? `Till ${str(p.tillCode)}` : "Till", amount ? `${dir} ${amount}` : ""].filter(Boolean).join(" · ");
  }
  if (r.kind === "REFUND") return ["Refund", amount].filter(Boolean).join(" · ");
  return amount || "Request";
}

function consequence(r: ApprovalRequest): string {
  if (r.kind === "TILL_VARIANCE") return "Approving closes the till with this difference; declining sends it back to be counted again. Your name and the time are saved with the answer.";
  if (r.kind === "REFUND") return "Approving gives the money back and records the refund; declining keeps the bill as it is. Your name and the time are saved with the answer.";
  return "Your name and the time are saved with the answer.";
}

/**
 * Approvals (drawings Manager-Approvals, Manager-Approvals-Phone, Manager-Phone-Approve)
 * on T6's requests for approval. Two kinds exist today: a till difference and a
 * refund. A void, a discount above the cap and a take-over have no request kind
 * yet (E9); they are left out and listed in the T10 report.
 */
export function ManagerApprovalsScreen({ recordId }: { recordId?: string }) {
  const router = useRouter();
  const [view, setView] = useState<View>("waiting");
  const [note, setNote] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const staff = useStaffNames();
  const waiting = useBoQuery<Page<ApprovalRequest>>(["approvals", "waiting"], "/api/approval-requests?scope=waiting", { refetchMs: 15_000 });
  const all = useBoQuery<Page<ApprovalRequest>>(["approvals", "all"], "/api/approval-requests?scope=all", { refetchMs: 30_000 });
  const selectedId = recordId ?? (typeof router.query.id === "string" ? router.query.id : undefined);
  const record = useBoQuery<ApprovalRequest>(["approvals", "one", selectedId], selectedId ? `/api/approval-requests/${selectedId}` : null);
  const decide = useBoWrite<ApprovalRequest>([["approvals"], ["dash"]]);

  const answered = useMemo(
    () => (all.data?.data ?? []).filter((r) => r.status !== "PENDING" && isToday(r.decidedAt ?? r.requestedAt)),
    [all.data],
  );
  const list = view === "waiting" ? waiting.data?.data ?? [] : answered;

  function open(id: string, phone: boolean) {
    setNote("");
    setDone(null);
    decide.reset();
    if (phone) void router.push(`/manager/approvals/${id}`);
    else void router.replace({ pathname: "/manager/approvals", query: { id } }, undefined, { shallow: true });
  }

  function answer(r: ApprovalRequest, decision: "APPROVE" | "DECLINE") {
    decide.mutate(
      { method: "POST", path: `/api/approval-requests/${r.id}/decide`, body: { decision, note: note.trim() || undefined } },
      { onSuccess: () => setDone(decision === "APPROVE" ? "Approved. The person who asked sees it at once." : "Declined. The person who asked sees it at once.") },
    );
  }

  const r = record.data;
  const asker = r ? personName(r.requestedBy, staff.name(r.requestedById)) : "";
  const pending = r?.status === "PENDING";

  const detail = (phone: boolean) =>
    !r ? null : (
      <>
        <Card label="The request" size={phone ? "touch" : "laptop"} padding="regular">
          {facts(r, asker).map(([l, v]) => (
            <Fact key={l} label={l} value={v} />
          ))}
          {!pending ? (
            <Fact
              label="Answer"
              value={`${r.status === "APPROVED" ? "Approved" : r.status === "DECLINED" ? "Declined" : "Withdrawn"}${r.decidedBy ? ` by ${personName(r.decidedBy, "")}` : ""}${r.decidedAt ? ` · ${clock(r.decidedAt)}` : ""}`}
            />
          ) : null}
        </Card>
        {pending ? (
          <>
            <TextInput label="A note with your answer (optional)" value={note} onChange={setNote} size={phone ? "touch" : "laptop"} />
            <Text variant="sup" tone="muted">{consequence(r)}</Text>
          </>
        ) : null}
        {done ? <Banner tone="amber" title={done} /> : null}
        {decide.isError ? <Banner tone="red" title={boError(decide.error)} /> : null}
      </>
    );

  const actions = (phone: boolean) =>
    r && pending && !done ? (
      <>
        <Button tone={phone ? "danger" : "tonal"} size={phone ? "touch" : "laptop"} fill={!phone} disabled={decide.isPending} onClick={() => answer(r, "DECLINE")}>
          Decline
        </Button>
        <Button tone="filled" size={phone ? "touch" : "laptop"} fill disabled={decide.isPending} onClick={() => answer(r, "APPROVE")}>
          {decide.isPending ? "Saving…" : APPROVE_WORD[r.kind] ?? "Approve"}
        </Button>
      </>
    ) : null;

  const rows = (phone: boolean) =>
    list.length === 0 ? (
      <Card label="Requests" size={phone ? "touch" : "laptop"}>
        <Empty
          icon="approvals"
          line={view === "waiting" ? "Nothing waits for a manager. Requests reach supervisors first and come here when nobody answers." : "Nothing answered yet today."}
        />
      </Card>
    ) : (
      <Card label="Requests" size={phone ? "touch" : "laptop"}>
        <RowGroup>
          {list.map((x) => (
            <Row
              key={x.id}
              size="tall"
              title={KIND_TITLE[x.kind] ?? "Request"}
              line={`${describe(x)} · ${staff.name(x.requestedById)} · ${clock(x.requestedAt)}`}
              current={x.id === selectedId}
              chevron={phone}
              trailing={
                x.status === "PENDING" ? (
                  <span className="flex flex-none items-center gap-kit-8">
                    <Text variant="sup" tone="muted" nowrap>{waited(x.waitingSeconds ?? 0)}</Text>
                    <Pill tone="amber">Waiting</Pill>
                  </span>
                ) : (
                  <Pill tone={x.status === "APPROVED" ? "green" : "neutral"}>{x.status === "APPROVED" ? "Approved" : x.status === "DECLINED" ? "Declined" : "Withdrawn"}</Pill>
                )
              }
              onClick={() => open(x.id, phone)}
            />
          ))}
        </RowGroup>
      </Card>
    );

  const waitingCount = waiting.data?.total ?? 0;
  const seg = (
    <Segmented
      label="Which requests"
      value={view}
      onChange={(k) => setView(k as View)}
      options={[
        { key: "waiting", label: `Waiting · ${waitingCount}` },
        { key: "answered", label: `Answered today · ${answered.length}` },
      ]}
    />
  );

  // A phone record: its own screen with a back button and the two answers at the foot.
  if (recordId) {
    return (
      <BackOfficeShell
        role={["manager", "owner"]}
        laptopKey="more"
        phoneKey="approvals"
        panel={{ trail: [{ label: "Approvals", onClick: () => void router.push("/manager/approvals") }], title: r ? `${KIND_TITLE[r.kind] ?? "Request"}` : "Request" }}
        phoneTitle={r ? KIND_TITLE[r.kind] ?? "Request" : "Request"}
        phoneSummary={r ? describe(r) : undefined}
        onPhoneBack={() => void router.push("/manager/approvals")}
        phoneFooter={
          r && pending && !done ? (
            <div className="flex gap-kit-12 bg-kit-card px-kit-16 pb-kit-16 pt-kit-12 shadow-kit-foot">{actions(true)}</div>
          ) : undefined
        }
      >
        {(phone) =>
          record.isError ? (
            <Failed what="This request" onRetry={() => void record.refetch()} />
          ) : !r ? (
            <Skeleton rows={4} />
          ) : phone ? (
            detail(true)
          ) : (
            <div className="grid grid-cols-3 gap-kit-20">
              <div className="col-span-2">{rows(false)}</div>
              <SidePanel title={KIND_TITLE[r.kind] ?? "Request"} line={describe(r)} footer={actions(false)}>{detail(false)}</SidePanel>
            </div>
          )
        }
      </BackOfficeShell>
    );
  }

  return (
    <BackOfficeShell
      role={["manager", "owner"]}
      laptopKey="more"
      phoneKey="approvals"
      panel={{ trail: [{ label: "Approvals" }], title: `Waiting · ${waitingCount}` }}
      phoneTitle="Approvals"
      phoneSummary={`${waitingCount} waiting`}
    >
      {(phone) =>
        waiting.isError ? (
          <Failed what="Approvals" onRetry={() => void waiting.refetch()} />
        ) : !waiting.data ? (
          <Skeleton rows={4} />
        ) : phone ? (
          <>
            {seg}
            {rows(true)}
          </>
        ) : (
          <div className="grid grid-cols-3 items-start gap-kit-20">
            <div className="col-span-2 flex flex-col gap-kit-16">
              {seg}
              {rows(false)}
              <Text variant="sup" tone="muted">Requests reach every supervisor on shift first; when nobody answers in time they come here and to your phone.</Text>
            </div>
            {r ? (
              <SidePanel
                title={KIND_TITLE[r.kind] ?? "Request"}
                line={describe(r)}
                status={pending ? <Pill tone="amber">{waited(r.waitingSeconds ?? 0)}</Pill> : undefined}
                onClose={() => void router.replace("/manager/approvals", undefined, { shallow: true })}
                footer={actions(false)}
              >
                {detail(false)}
              </SidePanel>
            ) : (
              <Card label="Choose a request" size="laptop">
                <Empty icon="approvals" line="Choose a request to see what it is about and answer it." />
              </Card>
            )}
          </div>
        )
      }
    </BackOfficeShell>
  );
}
