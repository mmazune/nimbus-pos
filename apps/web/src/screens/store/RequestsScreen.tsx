/**
 * The store keeper's Requests (drawing Store-Requests): what the stations asked for,
 * oldest first; Issue sends it (all, or less where the shelf is short), Decline says why. Below,
 * trips that arrived short or did not arrive: the loss stays here until a count closes it.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { Banner, Button, Card, Field, Pill, Row, RowGroup, Sheet, Text } from "@/components/kit";
import { useTouchHeader } from "@/components/pos-shell/TouchShell";
import { useAuth } from "@/lib/auth/AuthProvider";

import { useWide } from "../floor/useWide";
import { errorWords } from "../shared/words";
import { amountWords, declineRequest, issueRequest, listRequests, loadLevels, typedAmount, type StoreRequest } from "./stock-data";
import { live } from "@/lib/api/live";

function hhmm(iso?: string | null) {
  return iso ? new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Kampala" }).format(new Date(iso)) : "";
}

export function RequestsScreen() {
  const { accessToken, branchId, user } = useAuth();
  const qc = useQueryClient();
  const wide = useWide();
  const ctx = useMemo(() => (accessToken && branchId ? { token: accessToken, branchId } : null), [accessToken, branchId]);
  const canIssue = Boolean(user?.permissions?.includes("pos:store:issue"));
  const [chosen, setChosen] = useState<string | null>(null);
  const [issuing, setIssuing] = useState<StoreRequest | null>(null);
  const [declining, setDeclining] = useState<StoreRequest | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["store", "requests-screen", branchId],
    enabled: Boolean(ctx),
    ...live(5_000), // As often as the alerts that badge it
    queryFn: async () => {
      const [waiting, losses, lv] = await Promise.all([listRequests(ctx!, { status: "REQUESTED" }), listRequests(ctx!, { losses: true }), loadLevels(ctx!)]);
      return { waiting: [...waiting].reverse(), losses, stores: lv.stores, levels: lv.levels };
    },
  });
  const d = q.data;
  const names = useMemo(() => new Map((d?.levels ?? []).map((l) => [l.inventoryItemId, { name: l.name, kind: l.kind }])), [d?.levels]);
  const storeName = (id: string) => d?.stores.find((s) => s.id === id)?.name ?? "A store";
  const selected = d?.waiting.find((r) => r.id === chosen) ?? d?.waiting[0] ?? null;
  const onShelf = (r: StoreRequest, itemId: string) => d?.levels.find((l) => l.storeId === r.fromStoreId && l.inventoryItemId === itemId)?.onHand ?? null;

  useTouchHeader({ title: "Requests", summary: d ? `${d.waiting.length === 1 ? "1 waiting" : `${d.waiting.length} waiting`}${d.losses.length ? ` · ${d.losses.length} came short` : ""}` : undefined, asAt: q.dataUpdatedAt || undefined });

  const detail = (r: StoreRequest) => (
    <div className="flex flex-col gap-kit-12" data-store-request={r.id}>
      <Text variant="h" as="h2">{`${storeName(r.toStoreId)} asks`}</Text>
      <Text variant="sup" tone="muted">{`From the ${storeName(r.fromStoreId)} · asked ${hhmm(r.createdAt)}${r.suggested ? " · the suggested request" : ""}`}</Text>
      <RowGroup>
        {r.lines.map((l) => {
          const n = names.get(l.inventoryItemId);
          const shelf = onShelf(r, l.inventoryItemId);
          return <Row key={l.id} title={n?.name ?? "An item"} line={shelf !== null ? `${amountWords(shelf, n?.kind)} on the shelf` : undefined} trailing={<Text variant="row">{amountWords(l.requested, n?.kind)}</Text>} />;
        })}
      </RowGroup>
      {canIssue ? (
        <div className="flex gap-kit-8">
          <Button tone="text" onClick={() => setDeclining(r)}>Decline</Button>
          <Button tone="filled" fill onClick={() => setIssuing(r)}>Issue</Button>
        </div>
      ) : null}
    </div>
  );

  const list = (
    <Card padding="regular" label="Waiting">
      <div className="flex flex-col gap-kit-8">
        {!d ? <Text variant="body" tone="muted">Reading the requests…</Text> : d.waiting.length === 0 ? <Text variant="body" tone="muted">Nothing is waiting.</Text> : null}
        <RowGroup>
          {(d?.waiting ?? []).map((r) => (
            <Row
              key={r.id}
              title={storeName(r.toStoreId)}
              line={`${r.lines.length === 1 ? "1 item" : `${r.lines.length} items`} · asked ${hhmm(r.createdAt)}`}
              // How long it has waited, as a word on a tint (it climbs to a supervisor after 15 min).
              trailing={<Pill tone={waitedMin(r.createdAt) >= 15 ? "red" : "amber"}>{`Waiting ${waitedWords(r.createdAt)}`}</Pill>}
              current={selected?.id === r.id}
              onClick={() => setChosen(r.id)}
            />
          ))}
        </RowGroup>
      </div>
    </Card>
  );

  const losses = d && d.losses.length ? (
    <Card padding="regular" label="Came short">
      <div className="flex flex-col gap-kit-8" data-store-losses>
        <Text variant="row">Came short · open until a count</Text>
        <RowGroup>
          {d.losses.map((r) => (
            <Row
              key={r.id}
              title={`${storeName(r.toStoreId)} · ${r.lines.filter((l) => (l.shortBy ?? 0) > 0).map((l) => `${names.get(l.inventoryItemId)?.name ?? "An item"} ${amountWords(l.shortBy, names.get(l.inventoryItemId)?.kind)} short`).join(", ") || "did not arrive"}`}
              trailing={Number(r.transitLoss ?? 0) > 0 ? <Pill tone="red">{`UGX ${Math.round(Number(r.transitLoss)).toLocaleString("en-GB")}`}</Pill> : <Pill tone="red">Short</Pill>}
            />
          ))}
        </RowGroup>
      </div>
    </Card>
  ) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-kit-14 px-kit-16 pb-kit-16 pt-kit-14 sm:px-kit-32 sm:pt-kit-16" data-store-requests>
      {notice ? <Banner tone="green" title={notice} /> : null}
      {wide.phone ? (
        <>
          {selected ? <Card padding="regular" label="The request">{detail(selected)}</Card> : null}
          {list}
          {losses}
        </>
      ) : (
        <div className="flex min-h-0 gap-kit-20">
          <div className="flex min-w-kit-0 flex-1 flex-col gap-kit-14">
            {list}
            {losses}
          </div>
          <aside className="w-kit-sheet-wide-gap flex-none">{selected ? <Card padding="roomy" label="The request">{detail(selected)}</Card> : null}</aside>
        </div>
      )}
      {issuing && ctx ? (
        <IssueSheet
          request={issuing}
          names={names}
          placement={wide.phone ? "bottom" : "middle"}
          onClose={() => setIssuing(null)}
          onIssue={async (lines) => {
            await issueRequest(ctx, issuing.id, lines);
            setIssuing(null);
            setNotice(`Issued to the ${storeName(issuing.toStoreId)}.`);
            await qc.invalidateQueries({ queryKey: ["store"] });
          }}
        />
      ) : null}
      {declining && ctx ? (
        <DeclineSheet
          placement={wide.phone ? "bottom" : "middle"}
          onClose={() => setDeclining(null)}
          onDecline={async (why) => {
            await declineRequest(ctx, declining.id, why);
            setDeclining(null);
            setNotice("Declined. The station sees why.");
            await qc.invalidateQueries({ queryKey: ["store"] });
          }}
        />
      ) : null}
    </div>
  );
}

function IssueSheet({ request, names, placement, onClose, onIssue }: { request: StoreRequest; names: Map<string, { name: string; kind: "COUNT" | "WEIGHT" | "VOLUME" | null }>; placement: "middle" | "bottom"; onClose: () => void; onIssue: (lines?: Array<{ lineId: string; amount: string; unit: string }>) => Promise<void> }) {
  const [typed, setTyped] = useState<Record<string, string>>(() => Object.fromEntries(request.lines.map((l) => [l.id, String(l.requested / 1000)])));
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const changed = request.lines.some((l) => Number(typed[l.id] ?? 0) * 1000 !== l.requested);
  return (
    <Sheet
      placement={placement}
      title="Issue"
      summary="What was asked is filled in. Send less where the shelf is short."
      onClose={onClose}
      footer={
        <>
          <Button tone="text" onClick={onClose}>Cancel</Button>
          <span className="flex-1" />
          <Button
            tone="filled"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setFailure(null);
              try {
                await onIssue(changed ? request.lines.map((l) => ({ lineId: l.id, ...typedAmount(typed[l.id] ?? "0", names.get(l.inventoryItemId)?.kind) })) : undefined);
              } catch (e) {
                setFailure(errorWords(e, "Nothing was issued. Try again."));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Issuing…" : changed ? "Issue these amounts" : "Issue all"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-kit-12" data-store-issue>
        {request.lines.map((l) => {
          const n = names.get(l.inventoryItemId);
          return (
            <div key={l.id} className="grid grid-cols-2 items-end gap-kit-12">
              <div className="flex flex-col">
                <Text variant="row">{n?.name ?? "An item"}</Text>
                <Text variant="sup" tone="muted">{`Asked ${amountWords(l.requested, n?.kind)}`}</Text>
              </div>
              <Field label={`Send, ${n?.kind === "WEIGHT" ? "kg" : n?.kind === "VOLUME" ? "L" : "pieces"}`} value={typed[l.id] ?? ""} onChange={(v) => setTyped((t) => ({ ...t, [l.id]: v.replace(/[^\d.]/g, "") }))} inputMode="decimal" />
            </div>
          );
        })}
        {failure ? <Text variant="sup" tone="red">{failure}</Text> : null}
      </div>
    </Sheet>
  );
}

function DeclineSheet({ placement, onClose, onDecline }: { placement: "middle" | "bottom"; onClose: () => void; onDecline: (why: string) => Promise<void> }) {
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Sheet
      placement={placement}
      title="Decline the request"
      summary="The station sees why."
      onClose={onClose}
      footer={
        <>
          <Button tone="text" onClick={onClose}>Cancel</Button>
          <span className="flex-1" />
          <Button tone="danger" disabled={busy || !why.trim()} onClick={async () => { setBusy(true); try { await onDecline(why.trim()); } finally { setBusy(false); } }}>Decline</Button>
        </>
      }
    >
      <Field label="Why" value={why} onChange={setWhy} required placeholder="None left on the shelf" />
    </Sheet>
  );
}

function waitedMin(iso: string | undefined): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : Math.max(0, Math.floor((Date.now() - t) / 60_000));
}

function waitedWords(iso: string | undefined): string {
  const m = waitedMin(iso);
  return m < 1 ? "just now" : `${m} min`;
}
