import { useRouter } from "next/router";
import { useEffect, useState, type ReactNode } from "react";

import { Banner, Button, Card, Row, RowGroup, Text } from "@/components/kit";
import { TextInput } from "@/components/kit/laptop";
import { boError, useBoQuery, useBoWrite } from "@/lib/backoffice/api";
import { figure, toCents } from "@/lib/backoffice/money";
import { STATION_WORD } from "@/lib/backoffice/menu";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Failed, Skeleton } from "@/screens/backoffice/parts";

type Settings = {
  discountApprovalThreshold?: string | null;
  tillVarianceLimit?: string | null;
  wasteValueLimit?: string | null;
  approvalClimbMinutes?: number | null;
  businessDayEndsHour?: number | null;
};
type Station = { station: string; greenSeconds: number; amberSeconds: number; redSeconds: number; configured: boolean };
type Page = "limits" | "stations" | "day";

const PAGES: ReadonlyArray<{ key: Page; title: string }> = [
  { key: "stations", title: "Stations and late times" },
  { key: "limits", title: "Limits" },
  { key: "day", title: "The business day" },
];

function whole(v: string) {
  return v.replace(/[^\d]/g, "");
}

/**
 * Settings (drawings Settings-Limits, Settings-Stations, Settings-Business-Day and
 * their phone versions), as far as an endpoint holds them today: the discount
 * that needs approval, the till difference a supervisor signs, when an
 * unanswered approval climbs, each station's late times and when the business
 * day ends. The waste limit and the count rule are shown as they stand (no route
 * changes them yet). Areas and tables, stores, and tax and currency open their
 * own screens.
 */
export function SettingsScreen() {
  const router = useRouter();
  const chosenPage = ["limits", "stations", "day"].includes(String(router.query.page));
  const page = (chosenPage ? router.query.page : "limits") as Page;
  const settings = useBoQuery<Settings>(["settings"], "/api/settings");
  const stations = useBoQuery<{ stations: Station[] }>(["settings", "stations"], "/api/kds/stations");
  const areas = useBoQuery<{ areas: Array<{ tables: unknown[]; isActive: boolean; putAwayAt: string | null }> }>(["floor", "areas"], "/api/areas?includePutAway=false");
  const stores = useBoQuery<{ stores: unknown[] }>(["stock", "stores"], "/api/stores");
  const write = useBoWrite([["settings"]]);
  const [form, setForm] = useState<Record<string, string> | null>(null);
  const [said, setSaid] = useState<{ tone: "amber" | "red"; text: string } | null>(null);

  useEffect(() => {
    if (!settings.data || !stations.data || form) return;
    const s = settings.data;
    const f: Record<string, string> = {
      discount: whole(String(toCents(s.discountApprovalThreshold ?? "0") / 100n)),
      till: whole(String(toCents(s.tillVarianceLimit ?? "0") / 100n)),
      climb: String(s.approvalClimbMinutes ?? 3),
      dayEnds: String(s.businessDayEndsHour ?? 5),
    };
    for (const st of stations.data.stations) {
      f[`amber:${st.station}`] = String(Math.round(st.amberSeconds / 60));
      f[`red:${st.station}`] = String(Math.round(st.redSeconds / 60));
    }
    setForm(f);
  }, [settings.data, stations.data, form]);

  const go = (p: Page) => {
    setSaid(null);
    void router.replace({ pathname: "/manager/settings", query: { page: p } }, undefined, { shallow: true });
  };
  const set = (k: string, v: string) => {
    setSaid(null);
    setForm((f) => ({ ...(f ?? {}), [k]: whole(v) }));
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
          body: { discountApprovalThreshold: form.discount || "0", tillVarianceLimit: form.till || "0", approvalClimbMinutes: climb },
        });
      } else if (page === "day") {
        const h = Number(form.dayEnds);
        if (!(h >= 0 && h <= 23)) throw new Error("The day ends at an hour from 0 to 23.");
        await write.mutateAsync({ method: "PATCH", path: "/api/settings", body: { businessDayEndsHour: h } });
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
      setSaid({ tone: "amber", text: "Saved. Every screen uses the new values now." });
      setForm(null);
      void settings.refetch();
      void stations.refetch();
    } catch (e) {
      setSaid({ tone: "red", text: e instanceof Error && !("status" in e) ? e.message : boError(e) });
    }
  }

  const areaList = (areas.data?.areas ?? []).filter((a) => a.isActive && !a.putAwayAt);
  const tableCount = areaList.reduce((n, a) => n + a.tables.length, 0);
  const menu = (
    <Card label="Settings">
      <RowGroup>
        <Row title="Areas and tables" line={`${areaList.length} areas · ${tableCount} tables`} chevron onClick={() => void router.push("/manager/settings/floor")} />
        {PAGES.map((p) => (
          <Row
            key={p.key}
            title={p.title}
            line={p.key === "stations" ? `${stations.data?.stations.length ?? 0} stations` : p.key === "limits" ? "Caps, PINs and differences" : `Ends at ${String(settings.data?.businessDayEndsHour ?? 5).padStart(2, "0")}:00`}
            current={p.key === page}
            chevron
            onClick={() => go(p.key)}
          />
        ))}
        <Row title="Stores" line={`${stores.data?.stores.length ?? 0} store${stores.data?.stores.length === 1 ? "" : "s"}`} chevron onClick={() => void router.push("/manager/stock/stores")} />
        <Row title="Tax, currency and receipts" line="VAT, rounding, exchange rates" chevron onClick={() => void router.push("/manager/settings/general")} />
      </RowGroup>
    </Card>
  );

  const field = (k: string, label: string, unit: string, phone: boolean) => (
    <div className={phone ? "w-full" : "w-kit-search-w-sm"}>
      <TextInput label={label} quiet value={form?.[k] ? (unit === "UGX" ? figure(BigInt(form[k]) * 100n) : form[k]) : ""} onChange={(v) => set(k, v)} inputMode="numeric" figures size={phone ? "touch" : "laptop"} hint={unit === "UGX" ? undefined : unit} />
    </div>
  );
  const line = (title: string, sub: string, control: ReactNode, phone: boolean) =>
    phone ? (
      <div className="flex flex-col gap-kit-8 px-kit-16 py-kit-12">
        <Text variant="body" strong>{title}</Text>
        <Text variant="sup" tone="muted">{sub}</Text>
        {control}
      </div>
    ) : (
      <div className="flex items-center gap-kit-16 px-kit-16 py-kit-10">
        <div className="flex min-w-0 flex-1 flex-col">
          <Text variant="body" strong>{title}</Text>
          <Text variant="sup" tone="muted">{sub}</Text>
        </div>
        {control}
      </div>
    );

  const body = (phone: boolean) => {
    if (!form || !settings.data) return <Skeleton rows={5} />;
    if (page === "limits")
      return (
        <Card label="Limits" size={phone ? "touch" : "laptop"}>
          <RowGroup>
            {line("Discount without approval", "Up to this amount, UGX; above it a supervisor approves", field("discount", "Discount without approval, UGX", "UGX", phone), phone)}
            {line("Till over or short", "Above it, UGX, a supervisor signs", field("till", "Till difference limit, UGX", "UGX", phone), phone)}
            {line("Unanswered approval goes to you", "After this many minutes, on your phone and laptop", field("climb", "Minutes before an approval climbs", "minutes", phone), phone)}
            {line("Waste entry without a PIN", "A supervisor's PIN above it", <Text variant="body" strong nowrap>{`Up to UGX ${figure(toCents(settings.data.wasteValueLimit ?? "50000"))}`}</Text>, phone)}
            {line("Count difference", "Above it the manager writes a note", <Text variant="body" strong nowrap>2% or UGX 20,000</Text>, phone)}
          </RowGroup>
        </Card>
      );
    if (page === "day")
      return (
        <Card label="The business day" size={phone ? "touch" : "laptop"}>
          <RowGroup>
            {line("The day ends at", `${String(form.dayEnds || "0").padStart(2, "0")}:00, Kampala time; sales after midnight count to the day before until then`, field("dayEnds", "Hour the business day ends, 0 to 23", "an hour, 0 to 23", phone), phone)}
          </RowGroup>
        </Card>
      );
    return (
      <Card label="Stations and late times" size={phone ? "touch" : "laptop"}>
        <RowGroup>
          {(stations.data?.stations ?? []).map((st) =>
            line(
              STATION_WORD[st.station] ?? st.station,
              "Minutes on a ticket",
              <div className={phone ? "grid grid-cols-2 gap-kit-8" : "grid w-kit-sheet-side grid-cols-2 gap-kit-8"}>
                <TextInput label="Getting late, min" value={form[`amber:${st.station}`] ?? ""} onChange={(v) => set(`amber:${st.station}`, v)} inputMode="numeric" figures size={phone ? "touch" : "laptop"} />
                <TextInput label="Late, min" value={form[`red:${st.station}`] ?? ""} onChange={(v) => set(`red:${st.station}`, v)} inputMode="numeric" figures size={phone ? "touch" : "laptop"} />
              </div>,
              phone,
            ),
          )}
        </RowGroup>
      </Card>
    );
  };

  const title = PAGES.find((p) => p.key === page)?.title ?? "Settings";
  const actions = (phone: boolean) => (
    <>
      <Button tone={phone ? "tonal" : "text"} size={phone ? "touch" : "laptop"} fill={phone} onClick={() => { setForm(null); setSaid(null); }}>Discard changes</Button>
      <Button tone="filled" size={phone ? "touch" : "laptop"} fill={phone} disabled={write.isPending || !form} onClick={() => void save()}>{write.isPending ? "Saving…" : "Save"}</Button>
    </>
  );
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
              chosenPage ? body(true) : menu
            ) : (
              <div className="grid grid-cols-3 items-start gap-kit-20">
                {menu}
                <div className="col-span-2 flex flex-col gap-kit-12">
                  {body(false)}
                  <Text variant="sup" tone="muted">{page === "stations" ? "A ticket turns amber when it is getting late and red when it is late, on the kitchen and bar screens." : page === "limits" ? "Every action above a limit is still allowed with a PIN or a note, and always written down with a name and a reason." : "The day report and day close follow this hour."}</Text>
                </div>
              </div>
            )}
          </>
        )
      }
    </BackOfficeShell>
  );
}
