import { useRouter } from "next/router";
import { useState } from "react";

import { Banner, Button, Card, Field, OptionTile, Pill, Row, RowGroup, Sheet, Text } from "@/components/kit";
import { DataTable, SheetLayer } from "@/components/kit/laptop";
import { BO, boError, useBoQuery, useBoWrite } from "@/lib/backoffice/api";
import { useBackOffice } from "@/lib/backoffice/session";
import { dateLabel } from "@/lib/backoffice/time";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Empty, Failed, Skeleton } from "@/screens/backoffice/parts";

import { TillPasswordStep, type TillPasswordTarget } from "./TillPasswordStep";

/**
 * J1 (T15 2b(c)): invitations for managers and accountants, built from the kit (drawings
 * reports/drawings/J1/Manager-Invitations and -Phone, after Manager-Staff). No answer carries an
 * invitation token or a temporary password any more, and none is shown: a waiting invitation is
 * opened on this till ("Open on this till") and the screen is handed to the person, who types their
 * own password (TillPasswordStep). Send again and Stop it sit in the invitation's sheet.
 */
type Invitation = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  roleName: string | null;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  expiresAt: string | null;
};

const STATE: Record<Invitation["status"], { tone: "amber" | "green" | "neutral"; word: string }> = {
  PENDING: { tone: "amber", word: "Waiting" },
  ACCEPTED: { tone: "green", word: "In" },
  REVOKED: { tone: "neutral", word: "Stopped" },
  EXPIRED: { tone: "neutral", word: "Ran out" },
};
const ROLES = ["Manager", "Accountant"] as const;

function nameOf(i: Invitation) {
  const n = [i.firstName, i.lastName ? `${i.lastName[0]}.` : ""].filter(Boolean).join(" ");
  return n || i.email;
}

export function InvitationsScreen() {
  const router = useRouter();
  const s = useBackOffice();
  const list = useBoQuery<Invitation[]>(["invitations"], "/api/onboarding/invitations");
  const write = useBoWrite([["invitations"]]);
  const rows = list.data ?? [];
  const waiting = rows.filter((r) => r.status === "PENDING" && (!r.expiresAt || new Date(r.expiresAt) > new Date()));
  const [said, setSaid] = useState<{ tone: "amber" | "red" | "green"; text: string } | null>(null);
  const [inviting, setInviting] = useState(false);
  const [draft, setDraft] = useState<{ email: string; role: (typeof ROLES)[number]; firstName: string; lastName: string }>({ email: "", role: "Manager", firstName: "", lastName: "" });
  const [open, setOpen] = useState<Invitation | null>(null);
  const [stopReason, setStopReason] = useState("");
  const [handover, setHandover] = useState<TillPasswordTarget | null>(null);

  async function invite() {
    setSaid(null);
    try {
      await write.mutateAsync({
        method: "POST",
        path: "/api/onboarding/invitations",
        body: { invitations: [{ email: draft.email.trim(), roleName: draft.role, ...(draft.firstName.trim() ? { firstName: draft.firstName.trim() } : {}), ...(draft.lastName.trim() ? { lastName: draft.lastName.trim() } : {}) }] },
      });
      setInviting(false);
      setSaid({ tone: "amber", text: `${draft.firstName.trim() || draft.email.trim()} is invited as ${draft.role.toLowerCase()}. When they are here, open the invitation on this till.` });
      setDraft({ email: "", role: "Manager", firstName: "", lastName: "" });
    } catch (e) {
      setSaid({ tone: "red", text: boError(e) });
    }
  }

  async function again(i: Invitation) {
    setSaid(null);
    try {
      await write.mutateAsync({ method: "POST", path: `/api/onboarding/invitations/${i.id}/resend` });
      setOpen(null);
      setSaid({ tone: "amber", text: `The invitation for ${nameOf(i)} runs for seven more days.` });
    } catch (e) {
      setSaid({ tone: "red", text: boError(e) });
    }
  }

  async function stop(i: Invitation) {
    setSaid(null);
    try {
      await write.mutateAsync({ method: "PATCH", path: `/api/onboarding/invitations/${i.id}/revoke`, body: stopReason.trim() ? { reason: stopReason.trim() } : {} });
      setOpen(null);
      setStopReason("");
      setSaid({ tone: "amber", text: `The invitation for ${nameOf(i)} is stopped. Nothing is deleted.` });
    } catch (e) {
      setSaid({ tone: "red", text: boError(e) });
    }
  }

  function openOnTill(i: Invitation) {
    setOpen(null);
    setHandover({ kind: "invitation", id: i.id, who: nameOf(i), role: i.roleName ?? "Manager", email: i.email, expiresAt: i.expiresAt, firstName: i.firstName, lastName: i.lastName });
  }

  if (handover && s.token && s.branchId) {
    return (
      <TillPasswordStep
        target={handover}
        token={s.token}
        branchId={s.branchId}
        venue={s.branchName || "Nimbus POS"}
        openedBy={s.name}
        onClose={(saved) => {
          const who = handover.who;
          setHandover(null);
          void list.refetch();
          setSaid(saved ? { tone: "green", text: `${who} is in and signs in with their own password.` } : null);
        }}
      />
    );
  }

  const live = open && waiting.some((w) => w.id === open.id);
  const sheet = open ? (
    <SheetLayer>
      <Sheet
        placement="side"
        title={nameOf(open)}
        summary={`${open.roleName ?? "Invitation"} · ${open.email}`}
        onClose={() => setOpen(null)}
        footer={
          live ? (
            <>
              <Button tone="text" onClick={() => setOpen(null)}>Cancel</Button>
              <Button tone="filled" fill onClick={() => openOnTill(open)}>Open on this till</Button>
            </>
          ) : (
            <Button tone="tonal" fill onClick={() => setOpen(null)}>Done</Button>
          )
        }
      >
        <div className="flex items-center justify-between gap-kit-8">
          <Text variant="cap" tone="muted">State</Text>
          <Pill tone={STATE[open.status].tone}>{live || open.status !== "PENDING" ? STATE[open.status].word : "Ran out"}</Pill>
        </div>
        {live ? (
          <>
            <Text variant="sup">{`When ${open.firstName ?? "they"} is here, open it on this till and hand the screen over. ${open.firstName ?? "They"} types their own password; you never see it.${open.expiresAt ? ` It runs out on ${dateLabel(open.expiresAt)}.` : ""}`}</Text>
            <Button tone="tonal" disabled={write.isPending} onClick={() => void again(open)}>Send again</Button>
            <Field label="Why stop it (optional)" value={stopReason} onChange={setStopReason} name="stop-reason" />
            <Button tone="danger" disabled={write.isPending} onClick={() => void stop(open)}>Stop this invitation</Button>
          </>
        ) : open.status === "PENDING" ? (
          <>
            <Text variant="sup">This invitation ran out. Send it again to give seven more days.</Text>
            <Button tone="tonal" disabled={write.isPending} onClick={() => void again(open)}>Send again</Button>
          </>
        ) : (
          <Text variant="sup" tone="muted">{open.status === "ACCEPTED" ? "They are in and sign in with their own password." : "Nothing more to do on this one."}</Text>
        )}
        {said?.tone === "red" ? <Banner tone="red" title={said.text} /> : null}
      </Sheet>
    </SheetLayer>
  ) : null;

  const inviteSheet = inviting ? (
    <SheetLayer>
      <Sheet
        placement="side"
        title="Invite someone"
        summary="A manager or an accountant, who signs in with an email"
        onClose={() => setInviting(false)}
        footer={
          <>
            <Button tone="text" onClick={() => setInviting(false)}>Cancel</Button>
            <Button tone="filled" fill disabled={write.isPending || !/^\S+@\S+\.\S+$/.test(draft.email.trim())} onClick={() => void invite()}>
              {write.isPending ? "Inviting…" : `Invite as ${draft.role.toLowerCase()}`}
            </Button>
          </>
        }
      >
        <Field label="Email" type="email" value={draft.email} onChange={(v) => setDraft({ ...draft, email: v })} name="invite-email" autoComplete="off" />
        <Text variant="sup" strong>Role</Text>
        <div className="grid grid-cols-2 gap-kit-8">
          {ROLES.map((r) => (
            <OptionTile key={r} label={r} current={draft.role === r} onClick={() => setDraft({ ...draft, role: r })} />
          ))}
        </div>
        <Field label="First name" value={draft.firstName} onChange={(v) => setDraft({ ...draft, firstName: v })} />
        <Field label="Last name" value={draft.lastName} onChange={(v) => setDraft({ ...draft, lastName: v })} />
        <Text variant="small" tone="muted">They choose their own password on a till, when you open the invitation there. Waiters, cashiers and the kitchen are added on Staff, with a PIN.</Text>
        {said?.tone === "red" ? <Banner tone="red" title={said.text} /> : null}
      </Sheet>
    </SheetLayer>
  ) : null;

  const addButton = (phone: boolean) => (
    <Button tone="filled" size={phone ? "touch" : "laptop"} icon="plus" onClick={() => { setSaid(null); setInviting(true); }}>Invite someone</Button>
  );

  return (
    <BackOfficeShell
      role={["manager", "owner"]}
      laptopKey={s.role === "owner" ? "more" : "staff"}
      phoneKey="more"
      panel={{ trail: [{ label: "Staff", onClick: () => void router.push("/manager/staff/directory") }], title: "Invitations", meta: `${waiting.length} waiting`, actions: addButton(false) }}
      phoneTitle="Invitations"
      phoneSummary={`${waiting.length} waiting`}
      onPhoneBack={() => void router.push(s.role === "owner" ? "/owner/more" : "/manager/more")}
    >
      {(phone) => (
        <>
          {said && said.tone !== "red" ? <Banner tone={said.tone} title={said.text} /> : null}
          {said?.tone === "red" && !open && !inviting ? <Banner tone="red" title={said.text} /> : null}
          <Text variant="sup" tone="muted">For managers and accountants, who sign in with an email and a password. They choose the password themselves, here on the till.</Text>
          {list.isError ? (
            <Failed what="Invitations" onRetry={() => void list.refetch()} />
          ) : !list.data ? (
            <Skeleton rows={4} />
          ) : rows.length === 0 ? (
            <Card label="Invitations"><Empty icon="staff" line="No invitations yet. Invite a manager or an accountant." /></Card>
          ) : phone ? (
            <>
              {addButton(true)}
              <Card label="Invitations">
                <RowGroup>
                  {rows.map((i) => {
                    const st = STATE[i.status];
                    const ranOut = i.status === "PENDING" && !waiting.some((w) => w.id === i.id);
                    return (
                      <Row
                        key={i.id}
                        title={nameOf(i)}
                        line={`${i.roleName ?? "Invitation"}${i.status === "PENDING" && i.expiresAt ? ` · runs out ${dateLabel(i.expiresAt)}` : ""}`}
                        trailing={<Pill tone={ranOut ? "neutral" : st.tone}>{ranOut ? "Ran out" : st.word}</Pill>}
                        chevron
                        onClick={() => setOpen(i)}
                      />
                    );
                  })}
                </RowGroup>
              </Card>
            </>
          ) : (
            <DataTable
              label="Invitations"
              onOpen={(id) => setOpen(rows.find((r) => r.id === id) ?? null)}
              columns={[
                { key: "who", label: "Who", span: 4, strong: true },
                { key: "role", label: "Role", span: 2 },
                { key: "until", label: "Runs out", span: 2 },
                { key: "state", label: "State", span: 2 },
                { key: "act", label: "", span: 2 },
              ]}
              rows={rows.map((i) => {
                const ranOut = i.status === "PENDING" && !waiting.some((w) => w.id === i.id);
                const st = ranOut ? { tone: "neutral" as const, word: "Ran out" } : STATE[i.status];
                return {
                  id: i.id,
                  label: `${nameOf(i)}, ${i.email}`,
                  cells: {
                    who: `${nameOf(i)} · ${i.email}`,
                    role: i.roleName ?? "",
                    until: i.status === "PENDING" && i.expiresAt ? dateLabel(i.expiresAt) : "",
                    state: <Pill tone={st.tone}>{st.word}</Pill>,
                    act: waiting.some((w) => w.id === i.id) ? <Text variant="sup" tone="link" strong>Open on this till</Text> : "",
                  },
                };
              })}
            />
          )}
          {sheet}
          {inviteSheet}
        </>
      )}
    </BackOfficeShell>
  );
}

export const INVITATIONS_KEY = [BO, "invitations"];
