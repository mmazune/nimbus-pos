import { useRouter } from "next/router";
import { useState } from "react";

import { Banner, Button, Card, Field, OptionTile, Pill, Row, RowGroup, Sheet, Stepper, Text } from "@/components/kit";
import { SetupTile, SheetLayer } from "@/components/kit/laptop";
import { boError, boDetails, useBoQuery, useBoWrite } from "@/lib/backoffice/api";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Empty, Failed, Skeleton } from "@/screens/backoffice/parts";

type Table = { id: string; label: string; capacity: number; status: string; isActive: boolean; isTab: boolean; tabNote: string | null; putAwayAt: string | null };
type Area = { id: string; name: string; kind: "TABLES" | "TABS"; sortOrder: number; isActive: boolean; putAwayAt: string | null; tables: Table[] };
type Sheets = { kind: "add" } | { kind: "table"; table: Table } | { kind: "area" } | null;

/** The number part of a label ("M12" → 12), for "next free number". */
function num(label: string): number {
  const m = /(\d+)\s*$/.exec(label);
  return m ? Number(m[1]) : 0;
}

/**
 * Floor set-up (drawings Manager-Floor, Settings-Areas and its phone version):
 * each area and its tables; add tables in bulk with their seats and first
 * number; change a table's seats; put a table or an area away (never deleted,
 * so old bills stay true); a new area, including a Tabs area for standing guests.
 * On T2's areas routes.
 */
export function FloorSetupScreen() {
  const router = useRouter();
  const areas = useBoQuery<{ areas: Area[] }>(["floor", "areas"], "/api/areas?includePutAway=false");
  const write = useBoWrite([["floor"]]);
  const [sheet, setSheet] = useState<Sheets>(null);
  const [said, setSaid] = useState<{ tone: "amber" | "red"; text: string } | null>(null);
  const [count, setCount] = useState(8);
  const [seats, setSeats] = useState(4);
  const [first, setFirst] = useState("");
  const [areaName, setAreaName] = useState("");
  const [areaKind, setAreaKind] = useState<"TABLES" | "TABS">("TABLES");

  const list = (areas.data?.areas ?? []).filter((a) => a.isActive && !a.putAwayAt);
  const chosenId = typeof router.query.area === "string" ? router.query.area : list[0]?.id;
  const area = list.find((a) => a.id === chosenId) ?? list[0];
  const tables = (area?.tables ?? []).filter((t) => t.isActive && !t.putAwayAt && !t.isTab);
  const tableCount = list.reduce((n, a) => n + a.tables.filter((t) => t.isActive && !t.putAwayAt && !t.isTab).length, 0);
  const openTabs = list.filter((a) => a.kind === "TABS").reduce((n, a) => n + a.tables.filter((t) => t.isTab && !t.putAwayAt).length, 0);
  const nextNumber = Math.max(0, ...list.flatMap((a) => a.tables.map((t) => num(t.label)))) + 1;
  const firstNumber = Number(first || nextNumber);
  const preview = Array.from({ length: count }, (_, i) => firstNumber + i);

  function chooseArea(id: string) {
    setSaid(null);
    void router.replace({ pathname: router.pathname, query: { ...router.query, area: id } }, undefined, { shallow: true });
  }

  async function run(w: Parameters<typeof write.mutateAsync>[0], ok: string) {
    setSaid(null);
    try {
      await write.mutateAsync(w);
      setSaid({ tone: "amber", text: ok });
      setSheet(null);
    } catch (e) {
      const taken = boDetails<{ numbers?: number[] }>(e)?.numbers;
      setSaid({ tone: "red", text: taken?.length ? `Tables ${taken.join(", ")} already exist. Choose another first number.` : boError(e) });
    }
  }

  const sheetEl =
    sheet?.kind === "add" && area ? (
      <SheetLayer>
        <Sheet
          placement="side"
          title="Add tables"
          summary={`To ${area.name}`}
          onClose={() => setSheet(null)}
          footer={
            <>
              <Button tone="text" onClick={() => setSheet(null)}>Cancel</Button>
              <Button
                tone="filled"
                fill
                disabled={write.isPending || firstNumber < 1}
                onClick={() => void run({ method: "POST", path: `/api/areas/${area.id}/tables`, body: { count, firstNumber, seats } }, `${count} tables added to ${area.name}.`)}
              >
                {write.isPending ? "Adding…" : `Add ${count} tables`}
              </Button>
            </>
          }
        >
          <div className="flex items-center justify-between gap-kit-12">
            <Text variant="body" strong>How many</Text>
            <Stepper value={String(count)} noun="tables" onDecrease={count > 1 ? () => setCount(count - 1) : undefined} onIncrease={count < 40 ? () => setCount(count + 1) : undefined} />
          </div>
          <div className="flex items-center justify-between gap-kit-12">
            <Text variant="body" strong>Seats at each</Text>
            <Stepper value={String(seats)} noun="seats" onDecrease={seats > 1 ? () => setSeats(seats - 1) : undefined} onIncrease={seats < 20 ? () => setSeats(seats + 1) : undefined} />
          </div>
          <Field label="First number" value={first || String(nextNumber)} onChange={(v) => setFirst(v.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" />
          <Text variant="sup" strong>{`You get tables ${preview[0]} to ${preview[preview.length - 1]}`}</Text>
          <div className="grid grid-cols-4 gap-kit-8">
            {preview.map((n) => (
              <OptionTile key={n} label={String(n)} disabled />
            ))}
          </div>
          {said?.tone === "red" ? <Banner tone="red" title={said.text} /> : null}
          <Text variant="small" tone="muted">A manager or a supervisor can add tables, also in the middle of a busy night. A table that has been used is put away, never deleted, so old bills stay true.</Text>
        </Sheet>
      </SheetLayer>
    ) : sheet?.kind === "table" ? (
      <SheetLayer>
        <TableSheet
          table={sheet.table}
          busy={write.isPending}
          error={said?.tone === "red" ? said.text : null}
          onClose={() => setSheet(null)}
          onSeats={(n) => void run({ method: "PATCH", path: `/api/tables/${sheet.table.id}/seats`, body: { seats: n } }, `Table ${sheet.table.label} now seats ${n}.`)}
          onPutAway={() => void run({ method: "POST", path: `/api/tables/${sheet.table.id}/put-away` }, `Table ${sheet.table.label} put away.`)}
        />
      </SheetLayer>
    ) : sheet?.kind === "area" ? (
      <SheetLayer>
        <Sheet
          placement="side"
          title="New area"
          onClose={() => setSheet(null)}
          footer={
            <>
              <Button tone="text" onClick={() => setSheet(null)}>Cancel</Button>
              <Button
                tone="filled"
                fill
                disabled={!areaName.trim() || write.isPending}
                onClick={() => void run({ method: "POST", path: "/api/areas", body: { name: areaName.trim(), kind: areaKind, sortOrder: list.length } }, `${areaName.trim()} added.`)}
              >
                Add the area
              </Button>
            </>
          }
        >
          <Field label="Name" value={areaName} onChange={setAreaName} placeholder="Main hall" />
          <div className="grid grid-cols-2 gap-kit-8">
            <OptionTile label="Tables" second="Numbered tables" current={areaKind === "TABLES"} onClick={() => setAreaKind("TABLES")} />
            <OptionTile label="Tabs" second="Guests standing" current={areaKind === "TABS"} onClick={() => setAreaKind("TABS")} />
          </div>
          {said?.tone === "red" ? <Banner tone="red" title={said.text} /> : null}
        </Sheet>
      </SheetLayer>
    ) : null;

  const areaRows = (
    <Card label="Areas">
      <RowGroup>
        {list.map((a) => {
          const n = a.tables.filter((t) => t.isActive && !t.putAwayAt && !t.isTab).length;
          return (
            <Row
              key={a.id}
              title={a.name}
              line={a.kind === "TABS" ? "For guests standing" : `${n} table${n === 1 ? "" : "s"}`}
              current={a.id === area?.id}
              chevron
              onClick={() => chooseArea(a.id)}
            />
          );
        })}
      </RowGroup>
    </Card>
  );

  const tileGrid = (phone: boolean) =>
    !area ? null : (
      <Card label={area.name} size={phone ? "touch" : "laptop"} padding="roomy">
        <div className="flex flex-col gap-kit-16">
          <div className="flex flex-wrap items-center justify-between gap-kit-12">
            <Text variant="h" as="h2">{area.name}</Text>
            {area.kind === "TABLES" ? (
              <Button tone="filled" size={phone ? "touch" : "laptop"} icon="plus" onClick={() => { setSaid(null); setFirst(""); setSheet({ kind: "add" }); }}>Add tables</Button>
            ) : (
              <Pill tone="brand">Tabs are opened by waiters</Pill>
            )}
          </div>
          {area.kind === "TABS" ? (
            <Text variant="sup" tone="muted">Waiters open a tab here for guests standing; each tab is put away when its bill is paid.</Text>
          ) : tables.length === 0 ? (
            <Empty icon="table" line="No tables in this area yet." action={{ label: "Add tables", onClick: () => setSheet({ kind: "add" }) }} />
          ) : (
            <div className={phone ? "grid grid-cols-3 gap-kit-8" : "grid grid-cols-6 gap-kit-12"}>
              {tables.map((t) => (
                <SetupTile key={t.id} name={t.label} line={`${t.capacity} seats`} onClick={() => { setSaid(null); setSheet({ kind: "table", table: t }); }} />
              ))}
            </div>
          )}
          <Button tone="text" size={phone ? "touch" : "laptop"} onClick={() => void run({ method: "POST", path: `/api/areas/${area.id}/put-away` }, `${area.name} put away.`)}>
            Put this area away
          </Button>
        </div>
      </Card>
    );

  return (
    <BackOfficeShell
      role="manager"
      laptopKey="more"
      phoneKey="more"
      panel={{
        trail: [{ label: "Settings", onClick: () => void router.push("/manager/settings") }],
        title: "Floor setup",
        meta: `${list.length} areas · ${tableCount} tables · ${openTabs} tabs open now`,
        actions: <Button tone="tonal" size="laptop" icon="plus" onClick={() => { setAreaName(""); setSheet({ kind: "area" }); }}>New area</Button>,
      }}
      phoneTitle="Floor setup"
      phoneSummary={`${list.length} areas · ${tableCount} tables`}
      onPhoneBack={() => void router.push("/manager/more")}
    >
      {(phone) => (
        <>
          {said?.tone === "amber" ? <Banner tone="amber" title={said.text} /> : null}
          {areas.isError ? (
            <Failed what="The floor" onRetry={() => void areas.refetch()} />
          ) : !areas.data ? (
            <Skeleton rows={5} />
          ) : phone ? (
            <>
              {areaRows}
              {tileGrid(true)}
              <Button tone="tonal" icon="plus" onClick={() => { setAreaName(""); setSheet({ kind: "area" }); }}>New area</Button>
            </>
          ) : (
            <div className="grid grid-cols-4 items-start gap-kit-20">
              {areaRows}
              <div className="col-span-3">{tileGrid(false)}</div>
            </div>
          )}
          {sheetEl}
        </>
      )}
    </BackOfficeShell>
  );
}

function TableSheet({ table, busy, error, onClose, onSeats, onPutAway }: { table: Table; busy: boolean; error: string | null; onClose: () => void; onSeats: (n: number) => void; onPutAway: () => void }) {
  const [n, setN] = useState(table.capacity);
  const inUse = table.status !== "AVAILABLE" && table.status !== "FREE";
  return (
    <Sheet
      placement="side"
      title={`Table ${table.label}`}
      summary={inUse ? "In use now" : "Free"}
      onClose={onClose}
      footer={
        <>
          <Button tone="danger" onClick={onPutAway} disabled={busy || inUse}>Put away</Button>
          <Button tone="filled" fill onClick={() => onSeats(n)} disabled={busy || n === table.capacity}>{`Save · ${n} seats`}</Button>
        </>
      }
    >
      <div className="flex items-center justify-between gap-kit-12">
        <Text variant="body" strong>Seats</Text>
        <Stepper value={String(n)} noun="seats" onDecrease={n > 1 ? () => setN(n - 1) : undefined} onIncrease={n < 20 ? () => setN(n + 1) : undefined} />
      </div>
      {inUse ? <Text variant="sup" tone="muted">A table in use is put away once its bill is paid.</Text> : null}
      {error ? <Banner tone="red" title={error} /> : null}
    </Sheet>
  );
}
