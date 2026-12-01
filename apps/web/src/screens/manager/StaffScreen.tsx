import { useQueries } from "@tanstack/react-query";
import { useRouter } from "next/router";
import { useMemo, useState } from "react";

import { Banner, Button, Card, Field, OptionTile, Pill, Row, RowGroup, Sheet, Text } from "@/components/kit";
import { DataTable, Fact, SheetLayer, TextInput } from "@/components/kit/laptop";
import { apiRequest, shouldRetryApiRequest } from "@/lib/api/client";
import { BO, boError, useBoQuery, useBoWrite } from "@/lib/backoffice/api";
import { shortName, type Employee } from "@/lib/backoffice/people";
import { useBackOffice } from "@/lib/backoffice/session";
import { clock, dateLabel } from "@/lib/backoffice/time";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Empty, Failed, Skeleton } from "@/screens/backoffice/parts";

type Membership = { userId: string; status: string; role: { name: string; jobRole: string | null } };
type PinStatus = { employeeId: string; pinEnabled: boolean; pinExists: boolean; pinIssuedAt: string | null; pinLastResetAt: string | null; isLocked: boolean; eligibleForPin: boolean };
type SetupCode = { who: string; token: string; expiresAt: string };

/** The roles a manager onboards from here (they sign in with a PIN). The seed's name for the store keeper is "Stock Manager". */
const ROLES: ReadonlyArray<{ name: string; label: string }> = [
  { name: "Waiter", label: "Waiter" },
  { name: "Cashier", label: "Cashier" },
  { name: "Supervisor", label: "Supervisor" },
  { name: "Chef", label: "Chef" },
  { name: "Bartender", label: "Bartender" },
  { name: "Stock Manager", label: "Store keeper" },
];
const ROLE_WORD: Record<string, string> = { "Stock Manager": "Store keeper" };
const STATUS_WORD: Record<string, { tone: "green" | "amber" | "neutral"; word: string }> = {
  ACTIVE: { tone: "green", word: "Active" },
  ON_LEAVE: { tone: "amber", word: "On leave" },
  SUSPENDED: { tone: "neutral", word: "Suspended" },
  TERMINATED: { tone: "neutral", word: "Left" },
};

function pinWord(p: PinStatus | undefined): { tone: "green" | "amber" | "neutral"; word: string } {
  if (!p) return { tone: "neutral", word: "…" };
  if (!p.eligibleForPin) return { tone: "neutral", word: "Password" };
  if (p.isLocked) return { tone: "amber", word: "Locked" };
  if (p.pinExists && p.pinEnabled) return { tone: "green", word: "Set" };
  if (p.pinExists && !p.pinEnabled) return { tone: "neutral", word: "Stopped" };
  return { tone: "amber", word: "Not set yet" };
}

/**
 * Staff (drawings Manager-Staff, Manager-Person and their phone versions) on
 * the safe people list (no private fields, no pay: R14), the branch's
 * memberships for each person's role, and T6's PIN routes. A PIN is only ever
 * set by its owner: adding a person or sending a reset gives a setup code to
 * hand over, never a PIN. Suspend stops the PIN at once; nothing is deleted.
 */
export function StaffScreen({ personId }: { personId?: string }) {
  const router = useRouter();
  const s = useBackOffice();
  const people = useBoQuery<{ data: Employee[]; total: number }>(["staff", "list"], "/api/hr/employees?take=100");
  const me = useBoQuery<{ context: { defaultOrganizationId: string } }>(["me"], "/api/auth/me");
  const org = me.data?.context.defaultOrganizationId;
  const members = useBoQuery<Membership[]>(["staff", "members"], org && s.branchId ? `/api/orgs/${org}/branches/${s.branchId}/memberships` : null);
  const list = (people.data?.data ?? []).filter((e) => e.branchId === s.branchId || !e.branchId);
  const pins = useQueries({
    queries: list.map((e) => ({
      queryKey: [BO, s.branchId, "staff", "pin", e.id],
      enabled: Boolean(s.token),
      queryFn: () => apiRequest<PinStatus>(`/api/hr/frontline-staff/${e.id}/quick-pin-status`, { token: s.token, branchId: s.branchId }),
      retry: shouldRetryApiRequest,
      staleTime: 30_000,
    })),
  });
  const pinOf = (id: string) => pins[list.findIndex((e) => e.id === id)]?.data;
  const roleOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const x of members.data ?? []) m.set(x.userId, ROLE_WORD[x.role.name] ?? x.role.name);
    return (userId: string | null) => (userId ? m.get(userId) ?? "No role here" : "No role here");
  }, [members.data]);

  const write = useBoWrite([["staff"]]);
  const [said, setSaid] = useState<{ tone: "amber" | "red"; text: string } | null>(null);
  const [code, setCode] = useState<SetupCode | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ firstName: "", lastName: "", phone: "+256 7", role: "Waiter" });
  const [edit, setEdit] = useState<{ firstName: string; lastName: string; phone: string } | null>(null);
  const q = typeof router.query.q === "string" ? router.query.q.toLowerCase() : "";
  const shown = list.filter((e) => !q || `${e.firstName} ${e.lastName}`.toLowerCase().includes(q));
  const person = list.find((e) => e.id === (personId ?? router.query.id));
  const pin = person ? pinOf(person.id) : undefined;

  async function onboard() {
    setSaid(null);
    try {
      const phone = draft.phone.replace(/\s+/g, "");
      const r = (await write.mutateAsync({
        method: "POST",
        path: "/api/hr/frontline-staff/onboard",
        body: {
          firstName: draft.firstName.trim(),
          lastName: draft.lastName.trim(),
          phone,
          roleName: draft.role,
          issueQuickPin: true,
          employee: { hireDate: new Date().toISOString().slice(0, 10), employmentType: "PERMANENT" },
        },
      })) as { employee: { id: string }; quickPin?: { pinSetup?: { setupToken: string; expiresAt: string } } };
      const setup = r.quickPin?.pinSetup;
      setAdding(false);
      setDraft({ firstName: "", lastName: "", phone: "+256 7", role: "Waiter" });
      if (setup) setCode({ who: shortName(draft.firstName, draft.lastName), token: setup.setupToken, expiresAt: setup.expiresAt });
      setSaid({ tone: "amber", text: `${shortName(draft.firstName, draft.lastName)} added as ${ROLE_WORD[draft.role] ?? draft.role}.` });
    } catch (e) {
      setSaid({ tone: "red", text: boError(e) });
    }
  }

  async function resetPin(e: Employee) {
    setSaid(null);
    try {
      const r = (await write.mutateAsync({ method: "POST", path: `/api/hr/frontline-staff/${e.id}/quick-pin/reset`, body: {} })) as {
        pinSetup?: { setupToken: string; expiresAt: string };
        quickPin?: { pinSetup?: { setupToken: string; expiresAt: string } };
      };
      const setup = r.quickPin?.pinSetup ?? r.pinSetup;
      if (setup) setCode({ who: shortName(e.firstName, e.lastName), token: setup.setupToken, expiresAt: setup.expiresAt });
      setSaid({ tone: "amber", text: `${shortName(e.firstName, e.lastName).replace(/\.$/, "")}’s old PIN has stopped working.` });
    } catch (err) {
      setSaid({ tone: "red", text: boError(err) });
    }
  }

  async function setActive(e: Employee, active: boolean) {
    setSaid(null);
    try {
      await write.mutateAsync({ method: "PATCH", path: `/api/hr/employees/${e.id}`, body: { status: active ? "ACTIVE" : "SUSPENDED" } });
      // Read the PIN's state now, never from a list that may not have loaded yet: a suspend must stop
      // the PIN whenever one exists (T12: the screen once said so while the PIN still worked).
      const ps = pinOf(e.id) ?? (await apiRequest<PinStatus>(`/api/hr/frontline-staff/${e.id}/quick-pin-status`, { token: s.token, branchId: s.branchId }));
      if (ps?.eligibleForPin && ps?.pinExists) {
        await write.mutateAsync({ method: "PATCH", path: `/api/hr/frontline-staff/${e.id}/quick-pin/${active ? "enable" : "disable"}`, body: {} });
      }
      setSaid({ tone: "amber", text: active ? `${shortName(e.firstName, e.lastName)} is active again.` : `${shortName(e.firstName, e.lastName)} is suspended; their PIN no longer opens a terminal.` });
    } catch (err) {
      setSaid({ tone: "red", text: boError(err) });
    }
  }

  async function saveDetails(e: Employee) {
    if (!edit) return;
    setSaid(null);
    try {
      await write.mutateAsync({ method: "PATCH", path: `/api/hr/employees/${e.id}`, body: { firstName: edit.firstName.trim(), lastName: edit.lastName.trim(), phone: edit.phone.replace(/\s+/g, "") } });
      setEdit(null);
      setSaid({ tone: "amber", text: "Saved." });
    } catch (err) {
      setSaid({ tone: "red", text: boError(err) });
    }
  }

  const who = code ? code.who.replace(/\.$/, "") : "";
  const codeCard = code ? (
    <Card label="Setup code" padding="roomy">
      <div className="flex flex-col gap-kit-8" data-setup-code>
        <Text variant="cap" tone="muted">{`Setup code for ${who}`}</Text>
        <Text variant="title" as="p">{code.token}</Text>
        <Text variant="sup">{`Hand this code to ${who}. On a terminal they open “Set my PIN”, type the code, then choose their own PIN twice. It works once, until ${clock(code.expiresAt)}. Nobody else sees their PIN.`}</Text>
        <Button tone="tonal" onClick={() => setCode(null)}>Done, it is handed over</Button>
      </div>
    </Card>
  ) : null;

  const personBody = (phone: boolean) => {
    if (!person) return null;
    const p = pinWord(pin);
    const st = STATUS_WORD[person.status] ?? STATUS_WORD.ACTIVE;
    const f = edit ?? { firstName: person.firstName, lastName: person.lastName, phone: person.phone ?? "" };
    return (
      <div className={phone ? "flex flex-col gap-kit-14" : "grid grid-cols-3 items-start gap-kit-20"}>
        <div className={phone ? "" : "col-span-2"}>
          <Card label="The person" size={phone ? "touch" : "laptop"} padding="roomy">
            <div className="flex flex-col gap-kit-16">
              <div className={phone ? "flex flex-col gap-kit-12" : "grid grid-cols-3 gap-kit-12"}>
                <TextInput label="First name" value={f.firstName} onChange={(v) => setEdit({ ...f, firstName: v })} size={phone ? "touch" : "laptop"} />
                <TextInput label="Last name" value={f.lastName} onChange={(v) => setEdit({ ...f, lastName: v })} size={phone ? "touch" : "laptop"} />
                <TextInput label="Phone" type="text" inputMode="tel" value={f.phone} onChange={(v) => setEdit({ ...f, phone: v })} size={phone ? "touch" : "laptop"} />
              </div>
              <Fact label="Role" value={roleOf(person.userId)} />
              <Fact label="Started" value={dateLabel(person.hireDate)} />
              <Text variant="sup" tone="muted">Rights come from the role. Pay is not shown here.</Text>
              {edit ? (
                <div className="flex gap-kit-8">
                  <Button tone="text" size={phone ? "touch" : "laptop"} onClick={() => setEdit(null)}>Discard changes</Button>
                  <Button tone="filled" size={phone ? "touch" : "laptop"} onClick={() => void saveDetails(person)} disabled={write.isPending}>Save</Button>
                </div>
              ) : null}
            </div>
          </Card>
        </div>
        <div className="flex flex-col gap-kit-14">
          <Card label="PIN" size={phone ? "touch" : "laptop"} padding="roomy">
            <div className="flex flex-col gap-kit-8">
              <div className="flex items-center justify-between gap-kit-8">
                <Text variant="cap" tone="muted">PIN</Text>
                <Pill tone={p.tone}>{p.word}</Pill>
              </div>
              {pin?.eligibleForPin ? (
                <>
                  <Text variant="sup">
                    {pin.pinExists
                      ? `Set by ${person.firstName}${pin.pinLastResetAt || pin.pinIssuedAt ? ` on ${dateLabel(pin.pinLastResetAt ?? pin.pinIssuedAt)}` : ""}.`
                      : `${person.firstName} has not set a PIN yet.`}
                  </Text>
                  <Text variant="small" tone="muted">{`Nobody but ${person.firstName} sees or sets the PIN, the manager included. If it is forgotten, send a reset; ${person.firstName} chooses a new one.`}</Text>
                  <Button tone="tonal" size={phone ? "touch" : "laptop"} disabled={write.isPending || person.status !== "ACTIVE"} onClick={() => void resetPin(person)}>
                    {`Send ${person.firstName} a PIN reset`}
                  </Button>
                </>
              ) : (
                <Text variant="sup" tone="muted">This role signs in with an email and a password, not a PIN.</Text>
              )}
            </div>
          </Card>
          <Card label="Status" size={phone ? "touch" : "laptop"} padding="roomy">
            <div className="flex flex-col gap-kit-8">
              <div className="flex items-center justify-between gap-kit-8">
                <Text variant="cap" tone="muted">Status</Text>
                <Pill tone={st.tone}>{st.word}</Pill>
              </div>
              {person.status === "ACTIVE" ? (
                <Button tone="danger" size={phone ? "touch" : "laptop"} disabled={write.isPending} onClick={() => void setActive(person, false)}>Suspend</Button>
              ) : (
                <Button tone="tonal" size={phone ? "touch" : "laptop"} disabled={write.isPending} onClick={() => void setActive(person, true)}>Make active again</Button>
              )}
              <Text variant="small" tone="muted">Suspend stops the PIN at once. Nothing the person did is deleted; a suspended person can be made active again.</Text>
            </div>
          </Card>
        </div>
      </div>
    );
  };

  const addSheet = adding ? (
    <SheetLayer>
      <Sheet
        placement="side"
        title="Add a person"
        summary="They set their own PIN with a setup code"
        onClose={() => setAdding(false)}
        footer={
          <>
            <Button tone="text" onClick={() => setAdding(false)}>Cancel</Button>
            <Button tone="filled" fill disabled={write.isPending || !draft.firstName.trim() || !draft.lastName.trim() || draft.phone.replace(/\D/g, "").length < 11} onClick={() => void onboard()}>
              {write.isPending ? "Adding…" : `Add as ${ROLES.find((r) => r.name === draft.role)?.label.toLowerCase()}`}
            </Button>
          </>
        }
      >
        <Field label="First name" value={draft.firstName} onChange={(v) => setDraft({ ...draft, firstName: v })} />
        <Field label="Last name" value={draft.lastName} onChange={(v) => setDraft({ ...draft, lastName: v })} />
        <Field label="Phone" value={draft.phone} onChange={(v) => setDraft({ ...draft, phone: v })} inputMode="tel" />
        <Text variant="sup" strong>Role</Text>
        <div className="grid grid-cols-2 gap-kit-8">
          {ROLES.map((r) => (
            <OptionTile key={r.name} label={r.label} current={draft.role === r.name} onClick={() => setDraft({ ...draft, role: r.name })} />
          ))}
        </div>
        {said?.tone === "red" ? <Banner tone="red" title={said.text} /> : null}
      </Sheet>
    </SheetLayer>
  ) : null;

  const addButton = (phone: boolean) => (
    <Button tone="filled" size={phone ? "touch" : "laptop"} icon="plus" onClick={() => { setSaid(null); setAdding(true); }}>Add a person</Button>
  );

  if (personId) {
    return (
      <BackOfficeShell
        role="manager"
        laptopKey="staff"
        phoneKey="more"
        panel={{
          trail: [{ label: "Staff", onClick: () => void router.push("/manager/staff/directory") }],
          title: person ? shortName(person.firstName, person.lastName) : "Person",
          status: person ? <Pill tone={(STATUS_WORD[person.status] ?? STATUS_WORD.ACTIVE).tone}>{(STATUS_WORD[person.status] ?? STATUS_WORD.ACTIVE).word}</Pill> : undefined,
        }}
        phoneTitle={person ? shortName(person.firstName, person.lastName) : "Person"}
        phoneSummary={person ? roleOf(person.userId) : undefined}
        onPhoneBack={() => void router.push("/manager/staff/directory")}
      >
        {(phone) => (
          <>
            {said ? <Banner tone={said.tone} title={said.text} /> : null}
            {codeCard}
            {people.isError ? <Failed what="This person" onRetry={() => void people.refetch()} /> : !people.data ? <Skeleton rows={4} /> : person ? personBody(phone) : <Card label="Not found"><Empty icon="staff" line="This person is not in this branch." /></Card>}
          </>
        )}
      </BackOfficeShell>
    );
  }

  return (
    <BackOfficeShell
      role="manager"
      laptopKey="staff"
      phoneKey="more"
      panel={{ trail: [{ label: "Staff" }], title: "People", meta: `${shown.length} in this branch`, actions: addButton(false) }}
      phoneTitle="Staff"
      phoneSummary={`${shown.length} people`}
      onPhoneBack={() => void router.push("/manager/more")}
    >
      {(phone) => (
        <>
          {said ? <Banner tone={said.tone} title={said.text} /> : null}
          {codeCard}
          {people.isError ? (
            <Failed what="Staff" onRetry={() => void people.refetch()} />
          ) : !people.data ? (
            <Skeleton rows={6} />
          ) : phone ? (
            <>
              {addButton(true)}
              <Card label="People">
                <RowGroup>
                  {shown.map((e) => {
                    const p = pinWord(pinOf(e.id));
                    return (
                      <Row
                        key={e.id}
                        initials={`${e.firstName[0] ?? ""}${e.lastName[0] ?? ""}`}
                        title={shortName(e.firstName, e.lastName)}
                        line={`${roleOf(e.userId)} · ${p.word === "Password" ? "signs in with a password" : `PIN ${p.word.toLowerCase()}`}`}
                        trailing={<Pill tone={(STATUS_WORD[e.status] ?? STATUS_WORD.ACTIVE).tone}>{(STATUS_WORD[e.status] ?? STATUS_WORD.ACTIVE).word}</Pill>}
                        chevron
                        onClick={() => void router.push(`/manager/staff/directory/${e.id}`)}
                      />
                    );
                  })}
                </RowGroup>
              </Card>
            </>
          ) : (
            <DataTable
              label="People"
              onOpen={(id) => void router.push(`/manager/staff/directory/${id}`)}
              columns={[
                { key: "name", label: "Name", span: 3, strong: true },
                { key: "role", label: "Role", span: 2 },
                { key: "phone", label: "Phone", span: 3 },
                { key: "pin", label: "Own PIN", span: 2 },
                { key: "status", label: "Status", span: 2 },
              ]}
              rows={shown.map((e) => {
                const p = pinWord(pinOf(e.id));
                const st = STATUS_WORD[e.status] ?? STATUS_WORD.ACTIVE;
                return {
                  id: e.id,
                  label: `${e.firstName} ${e.lastName}`,
                  cells: {
                    name: `${e.firstName} ${e.lastName}`,
                    role: roleOf(e.userId),
                    phone: e.phone ?? "",
                    pin: <Pill tone={p.tone}>{p.word}</Pill>,
                    status: <Pill tone={st.tone}>{st.word}</Pill>,
                  },
                };
              })}
            />
          )}
          {addSheet}
        </>
      )}
    </BackOfficeShell>
  );
}
