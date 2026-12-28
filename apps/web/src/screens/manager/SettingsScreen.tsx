import { useRouter } from "next/router";
import { useEffect, useState, type ReactNode } from "react";

import { Banner, Button, Card, Chip, Row, RowGroup, Segmented, Text } from "@/components/kit";
import { SelectInput, TextInput } from "@/components/kit/laptop";
import { boError, useBoQuery, useBoWrite } from "@/lib/backoffice/api";
import { figure, toCents } from "@/lib/backoffice/money";
import { STATION_WORD } from "@/lib/backoffice/menu";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Failed, Skeleton } from "@/screens/backoffice/parts";

type Mode = "OFF" | "WARN" | "BLOCK";
type Settings = {
  discountApprovalThreshold?: string | null;
  tillVarianceLimit?: string | null;
  wasteValueLimit?: string | null;
  countVariancePct?: string | null;
  countVarianceValue?: string | null;
  approvalClimbMinutes?: number | null;
  businessDayEndsHour?: number | null;
  stockAvailabilityMode?: Mode | null;
  openItemCap?: string | null;
  serviceChargePct?: string | null;
  tipsAtPayment?: boolean | null;
};
type Station = { station: string; greenSeconds: number; amberSeconds: number; redSeconds: number; configured: boolean };
type StockItem = { menuItemId: string; name: string; station?: string; availability: { state: string; left: number | null; stock?: { left: number | null; mode: Mode | null; lowServings: number | null } | null } };
type HappyHour = { id: string; menuItemId: string; price: string; days: number[]; startMinute: number; endMinute: number; isActive?: boolean };
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
type MenuWorkspace = { items: Array<{ id: string; name: string; price: string; section: string }> };
type Page = "limits" | "stations" | "day" | "stock" | "money" | "happy";

const PAGES: ReadonlyArray<{ key: Page; title: string }> = [
  { key: "stations", title: "Stations and late times" },
  { key: "limits", title: "Limits" },
  { key: "day", title: "The business day" },
  { key: "stock", title: "Sold out from stock" },
  { key: "money", title: "Service charge and tips" },
  { key: "happy", title: "Happy hours" },
];
const MODES = [
  { key: "OFF", label: "Off" },
  { key: "WARN", label: "Warn" },
  { key: "BLOCK", label: "Block" },
] as const;
const MODE_LINE: Record<Mode, string> = {
  OFF: "Stock never stops a sale; servings left are not counted",
  WARN: "At zero the button says so and the item still sells",
  BLOCK: "At zero the item cannot be sent until stock comes in",
};
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOURS = Array.from({ length: 48 }, (_, i) => { const t = `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`; return { value: t, label: t }; });
const DAY_END = Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: `${String(h).padStart(2, "0")}:00` }));

function whole(v: string) {
  return v.replace(/[^\d]/g, "");
}
/** "12.5" kept as typed: digits and one point. */
function pct(v: string) {
  const m = v.replace(/[^\d.]/g, "").split(".");
  return m.length > 1 ? `${m[0]}.${m.slice(1).join("").slice(0, 2)}` : m[0];
}

/**
 * Settings (drawings Settings-Limits, Settings-Stations, Settings-Business-Day and their phone
 * versions; T9 phases 2 and 5): limits, each station's late times, when the business day ends,
 * sold out from stock (off, warn, block) for the venue and per item with its low mark, service
 * charge and tips, and happy hours. Every value saved is read back from the server. The waste limit
 * and the count rule are shown as they stand: no route changes them yet.
 */
export function SettingsScreen() {
  const router = useRouter();
  const chosenPage = PAGES.some((p) => p.key === router.query.page);
  const page = (chosenPage ? router.query.page : "limits") as Page;
  const settings = useBoQuery<Settings>(["settings"], "/api/settings");
  const stations = useBoQuery<{ stations: Station[] }>(["settings", "stations"], "/api/kds/stations");
  const stock = useBoQuery<{ items: StockItem[] }>(["settings", "stock-items"], "/api/menu/availability/stock");
  const happy = useBoQuery<{ data: HappyHour[] }>(["settings", "happy-hours"], "/api/happy-hours");
  const menu = useBoQuery<MenuWorkspace>(["menu", "workspace"], page === "happy" ? "/api/menu/workspace" : null);
  const areas = useBoQuery<{ areas: Array<{ tables: unknown[]; isActive: boolean; putAwayAt: string | null }> }>(["floor", "areas"], "/api/areas?includePutAway=false");
  const stores = useBoQuery<{ stores: unknown[] }>(["stock", "stores"], "/api/stores");
  const write = useBoWrite([["settings"]]);
  const [form, setForm] = useState<Record<string, string> | null>(null);
  // The per-item values as first shown, so a save sends only what the manager changed (the stock answer
  // gives each item's effective mode and low mark, not its own; an omitted field is left as it is).
  const [initial, setInitial] = useState<Record<string, string>>({});
  const [said, setSaid] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  const [hh, setHh] = useState({ item: "", price: "", from: "17:00", to: "19:00", days: [1, 2, 3, 4, 5] as number[] });

  useEffect(() => {
    // Every source the form reads must be in, or a per-item value would be missing and saved as cleared.
    if (!settings.data || !stations.data || (!stock.data && !stock.isError) || form) return;
    const s = settings.data;
    const f: Record<string, string> = {
      discount: whole(String(toCents(s.discountApprovalThreshold ?? "0") / 100n)),
      till: whole(String(toCents(s.tillVarianceLimit ?? "0") / 100n)),
      openItem: whole(String(toCents(s.openItemCap ?? "0") / 100n)),
      climb: String(s.approvalClimbMinutes ?? 3),
      dayEnds: String(s.businessDayEndsHour ?? 5),
      mode: s.stockAvailabilityMode ?? "WARN",
      service: String(Number(s.serviceChargePct ?? "0")),
      tips: s.tipsAtPayment ? "on" : "off",
    };
    for (const st of stations.data.stations) {
      f[`amber:${st.station}`] = String(Math.round(st.amberSeconds / 60));
      f[`red:${st.station}`] = String(Math.round(st.redSeconds / 60));
    }
    const venue = s.stockAvailabilityMode ?? "WARN";
    for (const it of stock.data?.items ?? []) {
      const m = it.availability.stock?.mode ?? null;
      // An effective mode equal to the venue's reads as "As the venue"; a different one is the item's own.
      f[`imode:${it.menuItemId}`] = m && m !== venue ? m : "";
      f[`ilow:${it.menuItemId}`] = it.availability.stock?.lowServings === null || it.availability.stock?.lowServings === undefined ? "" : String(it.availability.stock.lowServings);
    }
    setInitial({ ...f });
    setForm(f);
  }, [settings.data, stations.data, stock.data, stock.isError, form]);

  const go = (p: Page) => {
    setSaid(null);
    void router.replace({ pathname: "/manager/settings", query: { page: p } }, undefined, { shallow: true });
  };
  const set = (k: string, v: string) => {
    setSaid(null);
    setForm((f) => ({ ...(f ?? {}), [k]: v }));
  };

  async function save() {
    if (!form) return;
    setSaid(null);
    try {
      if (page === "limits") {
        const climb = Number(form.climb);
        if (!(climb >= 1 && climb <= 240)) throw new Error("The climb wait is between 1 and 240 minutes.");
        await write.mutateAsync({
          method: "PATCH",
          path: "/api/settings",
          body: { discountApprovalThreshold: form.discount || "0", tillVarianceLimit: form.till || "0", openItemCap: form.openItem || "0", approvalClimbMinutes: climb },
        });
      } else if (page === "day") {
        const h = Number(form.dayEnds);
        if (!(h >= 0 && h <= 23)) throw new Error("The day ends at an hour from 0 to 23.");
        await write.mutateAsync({ method: "PATCH", path: "/api/settings", body: { businessDayEndsHour: h } });
      } else if (page === "stock") {
        await write.mutateAsync({ method: "PATCH", path: "/api/settings", body: { stockAvailabilityMode: form.mode } });
        for (const it of stock.data?.items ?? []) {
          const mk = `imode:${it.menuItemId}`;
          const lk = `ilow:${it.menuItemId}`;
          if (!(mk in form) || !(lk in form)) continue;
          const body: { mode?: Mode | null; lowServings?: number | null } = {};
          if (form[mk] !== initial[mk]) body.mode = (form[mk] || null) as Mode | null;
          if (form[lk] !== initial[lk]) body.lowServings = form[lk] === "" ? null : Number(form[lk]);
          if (Object.keys(body).length) {
            await write.mutateAsync({ method: "PUT", path: `/api/menu/items/${it.menuItemId}/stock-mode`, body });
          }
        }
      } else if (page === "money") {
        const p = Number(form.service || "0");
        if (!(p >= 0 && p < 100)) throw new Error("The service charge is a share under 100%.");
        await write.mutateAsync({ method: "PATCH", path: "/api/settings", body: { serviceChargePct: form.service || "0", tipsAtPayment: form.tips === "on" } });
      } else if (page === "happy") {
        if (!hh.item || !hh.price || !hh.days.length) throw new Error("Choose the item, its happy-hour price and at least one day.");
        if (!/^\d{2}:\d{2}$/.test(hh.from) || !/^\d{2}:\d{2}$/.test(hh.to)) throw new Error("Give the hours as 17:00 and 19:00.");
        await write.mutateAsync({ method: "POST", path: "/api/happy-hours", body: { menuItemId: hh.item, price: hh.price, days: hh.days, from: hh.from, to: hh.to } });
        setHh({ ...hh, item: "", price: "" });
      } else {
        for (const st of stations.data?.stations ?? []) {
          const amber = Number(form[`amber:${st.station}`]) * 60;
          const red = Number(form[`red:${st.station}`]) * 60;
          if (!(amber > 0 && red > amber)) throw new Error(`${STATION_WORD[st.station] ?? st.station}: "late" must come after "getting late".`);
          if (amber !== st.amberSeconds || red !== st.redSeconds) {
            await write.mutateAsync({
              method: "PATCH",
              path: `/api/kds/sla-config/${st.station}`,
              body: { greenSeconds: Math.min(st.greenSeconds, amber), amberSeconds: amber, redSeconds: red },
            });
          }
        }
      }
      setSaid({ tone: "green", text: "Saved. Every screen uses the new values now." });
      setForm(null);
      await Promise.all([settings.refetch(), stations.refetch(), stock.refetch(), happy.refetch()]);
    } catch (e) {
      setSaid({ tone: "red", text: e instanceof Error && !("status" in e) ? e.message : boError(e) });
    }
  }

  const areaList = (areas.data?.areas ?? []).filter((a) => a.isActive && !a.putAwayAt);
  const tableCount = areaList.reduce((n, a) => n + a.tables.length, 0);
  const s = settings.data;
  const pageLine: Record<Page, string> = {
    stations: `${stations.data?.stations.length ?? 0} stations`,
    limits: "Caps, PINs and differences",
    day: `Ends at ${String(s?.businessDayEndsHour ?? 5).padStart(2, "0")}:00`,
    stock: `${MODES.find((m) => m.key === (s?.stockAvailabilityMode ?? "WARN"))?.label ?? "Warn"} for the venue`,
    money: `${Number(s?.serviceChargePct ?? "0") ? `${Number(s?.serviceChargePct)}% service charge` : "No service charge"} · tips ${s?.tipsAtPayment ? "on" : "off"}`,
    happy: `${happy.data?.data.length ?? 0} set`,
  };
  const menuCard = (
    <Card label="Settings">
      <RowGroup>
        <Row title="Areas and tables" line={`${areaList.length} areas · ${tableCount} tables`} chevron onClick={() => void router.push("/manager/settings/floor")} />
        {PAGES.map((p) => (
          <Row key={p.key} title={p.title} line={pageLine[p.key]} current={p.key === page} chevron onClick={() => go(p.key)} />
        ))}
        <Row title="Stores" line={`${stores.data?.stores.length ?? 0} store${stores.data?.stores.length === 1 ? "" : "s"}`} chevron onClick={() => void router.push("/manager/stock/stores")} />
        <Row title="Tax, currency and receipts" line="VAT, rounding, exchange rates" chevron onClick={() => void router.push("/manager/settings/general")} />
      </RowGroup>
    </Card>
  );

  const money = (k: string, label: string, phone: boolean) => (
    <div className={phone ? "w-full" : "w-kit-search-w-sm"}>
      <TextInput label={label} quiet value={form?.[k] ? figure(BigInt(form[k]) * 100n) : ""} onChange={(v) => set(k, whole(v))} inputMode="numeric" figures size={phone ? "touch" : "laptop"} />
    </div>
  );
  const plainField = (k: string, label: string, hint: string, phone: boolean, clean: (v: string) => string = whole) => (
    <div className={phone ? "w-full" : "w-kit-search-w-sm"}>
      <TextInput label={`${label}`} quiet value={form?.[k] ?? ""} onChange={(v) => set(k, clean(v))} inputMode="decimal" figures size={phone ? "touch" : "laptop"} />
    </div>
  );
  const line = (title: string, sub: string, control: ReactNode, phone: boolean, key?: string) =>
    phone ? (
      <div key={key} className="flex flex-col gap-kit-8 px-kit-16 py-kit-12">
        <Text variant="body" strong>{title}</Text>
        <Text variant="sup" tone="muted">{sub}</Text>
        {control}
      </div>
    ) : (
      <div key={key} className="flex items-center gap-kit-16 px-kit-16 py-kit-10">
        <div className="flex min-w-0 flex-1 flex-col">
          <Text variant="body" strong>{title}</Text>
          <Text variant="sup" tone="muted">{sub}</Text>
        </div>
        {control}
      </div>
    );

  const body = (phone: boolean) => {
    if (!form || !s) return <Skeleton rows={5} />;
    const size = phone ? "touch" : "laptop";
    if (page === "limits")
      return (
        <Card label="Limits" size={size}>
          <RowGroup>
            {line("Discount without approval", "Up to this amount, UGX; above it a supervisor approves", money("discount", "Discount without approval, UGX", phone), phone)}
            {line("Open item a waiter may enter", "Up to this price, UGX; above it a supervisor's PIN", money("openItem", "Open item cap, UGX", phone), phone)}
            {line("Till over or short", "Above it, UGX, a supervisor signs", money("till", "Till difference limit, UGX", phone), phone)}
            {line("Unanswered approval goes to you, minutes", "After this many minutes, on your phone and laptop", plainField("climb", "Minutes before an approval climbs", "min", phone), phone)}
            {line("Waste entry without a PIN", "A supervisor's PIN above it; fixed for now", <Text variant="body" strong nowrap>{`Up to UGX ${figure(toCents(s.wasteValueLimit ?? "50000"))}`}</Text>, phone)}
            {line("Count difference", "Above it the manager writes a note; fixed for now", <Text variant="body" strong nowrap>{`${Number(s.countVariancePct ?? "2")}% or UGX ${figure(toCents(s.countVarianceValue ?? "20000"))}`}</Text>, phone)}
          </RowGroup>
        </Card>
      );
    if (page === "day")
      return (
        <Card label="The business day" size={size}>
          <RowGroup>
            {line("The day ends at", "Kampala time; sales after midnight count to the day before until then", <div className={phone ? "w-full" : "w-kit-search-w-sm"}><SelectInput label="Hour the business day ends" quiet={!phone} value={form.dayEnds} onChange={(v) => set("dayEnds", v)} options={DAY_END} size={size} /></div>, phone)}
            {line("What resets when the day closes", "Sold-out marks and counted-down numbers; the chef sees yesterday's list at opening", <Text variant="body" strong nowrap>At close</Text>, phone)}
            {line("What stays open", "A loose end stops the close: open tables, unsent lines, uncounted tills, pending payments, requests on their way", <Text variant="body" strong nowrap>Until cleared</Text>, phone)}
          </RowGroup>
        </Card>
      );
    if (page === "stock") {
      const items = stock.data?.items ?? [];
      return (
        <div className="flex flex-col gap-kit-12">
          <Card label="For the venue" size={size}>
            <div className="flex flex-col gap-kit-10 px-kit-16 py-kit-14">
              <Text variant="body" strong>{"When an item's stock runs out"}</Text>
              <div className={phone ? "w-full" : "w-kit-sheet-side"}>
                <Segmented label="Sold out from stock, for the venue" value={form.mode} onChange={(k) => set("mode", k)} options={MODES} fill />
              </div>
              <Text variant="sup" tone="muted">{MODE_LINE[(form.mode as Mode) || "WARN"]}</Text>
            </div>
          </Card>
          <Card label="Per item" size={size}>
            <div className="px-kit-16 pt-kit-14">
              <Text variant="cap" tone="muted" as="h2">Per item</Text>
            </div>
            {items.length === 0 ? (
              <div className="px-kit-16 py-kit-12">
                <Text variant="sup" tone="muted">Items sold by recipe, as bought or by measure show here, each with its own setting and low mark.</Text>
              </div>
            ) : (
              <RowGroup>
                {items.map((it) =>
                  line(
                    it.name,
                    `${it.availability.stock?.left ?? it.availability.left ?? 0} servings left`,
                    <div className={phone ? "grid grid-cols-2 gap-kit-8" : "grid w-kit-sheet-side grid-cols-2 gap-kit-8"}>
                      <SelectInput
                        label="When it runs out"
                        value={form[`imode:${it.menuItemId}`] ?? ""}
                        onChange={(v) => set(`imode:${it.menuItemId}`, v)}
                        options={[{ value: "", label: "As the venue" }, ...MODES.map((m) => ({ value: m.key, label: m.label }))]}
                        size={size}
                      />
                      <TextInput label="Low mark, servings" value={form[`ilow:${it.menuItemId}`] ?? ""} onChange={(v) => set(`ilow:${it.menuItemId}`, whole(v))} inputMode="numeric" figures size={size} />
                    </div>,
                    phone,
                    it.menuItemId,
                  ),
                )}
              </RowGroup>
            )}
          </Card>
        </div>
      );
    }
    if (page === "money")
      return (
        <Card label="Service charge and tips" size={size}>
          <RowGroup>
            {line("Service charge, %", "A share added to every bill; 0 for none", plainField("service", "Service charge, %", "%", phone, pct), phone)}
            {line("A tip line at payment", "Tips are kept apart from sales", <Segmented label="Tips at payment" value={form.tips} onChange={(k) => set("tips", k)} options={[{ key: "off", label: "Off" }, { key: "on", label: "On" }]} fill={phone} />, phone)}
          </RowGroup>
        </Card>
      );
    if (page === "happy") {
      const names = new Map((menu.data?.items ?? []).map((i) => [i.id, i]));
      const list = happy.data?.data ?? [];
      return (
        <div className="flex flex-col gap-kit-12">
          <Card label="Happy hours" size={size}>
            {list.length === 0 ? (
              <div className="px-kit-16 py-kit-12">
                <Text variant="sup" tone="muted">No happy hour yet. Add one below: an item, its price, the days and the hours.</Text>
              </div>
            ) : (
              <RowGroup>
                {list.map((h) => (
                  <Row key={h.id} title={names.get(h.menuItemId)?.name ?? "An item"} line={`${h.days.map((d) => DAYS[d]).join(", ")} · ${hhmm(h.startMinute)} to ${hhmm(h.endMinute)}`} trailing={<Text variant="body" strong nowrap>{`UGX ${figure(toCents(h.price))}`}</Text>} />
                ))}
              </RowGroup>
            )}
          </Card>
          <Card label="Add a happy hour" size={size} padding="roomy">
            <div className="flex flex-col gap-kit-12">
              <Text variant="body" strong>Add a happy hour</Text>
              <SelectInput label="Item" value={hh.item} onChange={(v) => setHh({ ...hh, item: v })} options={[{ value: "", label: "Choose an item" }, ...[...(menu.data?.items ?? [])].sort((a, b) => a.name.localeCompare(b.name)).map((i) => ({ value: i.id, label: `${i.name} · UGX ${figure(toCents(i.price))}` }))]} size={size} />
              <div className={phone ? "flex flex-col gap-kit-12" : "grid grid-cols-3 gap-kit-12"}>
                <TextInput label="Happy-hour price, UGX" value={hh.price ? figure(BigInt(hh.price) * 100n) : ""} onChange={(v) => setHh({ ...hh, price: whole(v) })} inputMode="numeric" figures size={size} />
                <SelectInput label="From" value={hh.from} onChange={(v) => setHh({ ...hh, from: v })} options={HOURS} size={size} />
                <SelectInput label="To" value={hh.to} onChange={(v) => setHh({ ...hh, to: v })} options={HOURS} size={size} />
              </div>
              <div className="flex flex-wrap gap-kit-8 rounded-kit-control bg-kit-canvas p-kit-8" role="group" aria-label="Days">
                {DAYS.map((d, i) => (
                  <Chip key={d} label={d} current={hh.days.includes(i)} onClick={() => setHh({ ...hh, days: hh.days.includes(i) ? hh.days.filter((x) => x !== i) : [...hh.days, i].sort() })} />
                ))}
              </div>
            </div>
          </Card>
        </div>
      );
    }
    return (
      <Card label="Stations and late times" size={size}>
        <RowGroup>
          {(stations.data?.stations ?? []).map((st) =>
            line(
              STATION_WORD[st.station] ?? st.station,
              "Minutes on a ticket",
              <div className={phone ? "grid grid-cols-2 gap-kit-8" : "grid w-kit-sheet-side grid-cols-2 gap-kit-8"}>
                <TextInput label="Getting late, min" value={form[`amber:${st.station}`] ?? ""} onChange={(v) => set(`amber:${st.station}`, whole(v))} inputMode="numeric" figures size={size} />
                <TextInput label="Late, min" value={form[`red:${st.station}`] ?? ""} onChange={(v) => set(`red:${st.station}`, whole(v))} inputMode="numeric" figures size={size} />
              </div>,
              phone,
              st.station,
            ),
          )}
        </RowGroup>
      </Card>
    );
  };

  const title = PAGES.find((p) => p.key === page)?.title ?? "Settings";
  const saveWord = page === "happy" ? "Add happy hour" : "Save";
  const actions = (phone: boolean) => (
    <>
      {page === "happy" ? null : <Button tone={phone ? "tonal" : "text"} size={phone ? "touch" : "laptop"} fill={phone} onClick={() => { setForm(null); setSaid(null); }}>Discard changes</Button>}
      <Button tone="filled" size={phone ? "touch" : "laptop"} fill={phone} disabled={write.isPending || !form} onClick={() => void save()}>{write.isPending ? "Saving…" : saveWord}</Button>
    </>
  );
  const note: Record<Page, string> = {
    stations: "A ticket turns amber when it is getting late and red when it is late, on the kitchen and bar screens.",
    limits: "Every action above a limit is still allowed with a PIN or a note, and always written down with a name and a reason.",
    day: "The day report and day close follow this hour.",
    stock: "Block refuses only the line that cannot be made; the rest of the order goes. A chef or the manager can say \"We have it\" until day close.",
    money: "A change to the service charge or tips shows on the Exceptions report with who made it.",
    happy: "In the hours given, the item sells at the happy-hour price; its usual price is kept beside the line.",
  };
  return (
    <BackOfficeShell
      role="manager"
      laptopKey="more"
      phoneKey="more"
      panel={{ trail: [{ label: "Settings" }], title, actions: actions(false) }}
      phoneTitle={chosenPage ? title : "Settings"}
      phoneSummary={chosenPage ? "Settings" : undefined}
      onPhoneBack={() => void router.push(chosenPage ? "/manager/settings" : "/manager/more")}
      phoneFooter={chosenPage ? <div className="flex gap-kit-12 bg-kit-card px-kit-16 pb-kit-16 pt-kit-12 shadow-kit-foot">{actions(true)}</div> : undefined}
    >
      {(phone) =>
        settings.isError ? (
          <Failed what="Settings" onRetry={() => void settings.refetch()} />
        ) : (
          <>
            {said ? <Banner tone={said.tone} title={said.text} /> : null}
            {phone ? (
              chosenPage ? body(true) : menuCard
            ) : (
              <div className="grid grid-cols-3 items-start gap-kit-20">
                {menuCard}
                <div className="col-span-2 flex flex-col gap-kit-12">
                  {body(false)}
                  <Text variant="sup" tone="muted">{note[page]}</Text>
                </div>
              </div>
            )}
          </>
        )
      }
    </BackOfficeShell>
  );
}
