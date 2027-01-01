import { useRouter } from "next/router";
import { useMemo, useState } from "react";

import { Button, Card, Field, OptionTile, Pill, Row, RowGroup, Segmented, Text } from "@/components/kit";
import { DataTable, SelectInput } from "@/components/kit/laptop";
import { figure, toCents } from "@/lib/backoffice/money";
import { availabilityWord, placeOf, SECTION_WORD, SOLD_AS_WORD, STATION_WORD, useMenu, type WorkspaceItem } from "@/lib/backoffice/menu";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Empty, Failed, Skeleton } from "@/screens/backoffice/parts";

type Section = "FOOD" | "DRINKS";
const SOLD_OUT = "sold-out";

function q(v: string | string[] | undefined) {
  return typeof v === "string" ? v : "";
}

/**
 * Menu (drawings Manager-Menu-List, Manager-Menu-List-Phone): Food or Drinks,
 * then a group; search across the whole menu; today's state of each item, with
 * sold out as its own view. A row opens the item. On the workspace and the
 * menu items list (how each is sold).
 */
export function MenuListScreen() {
  const router = useRouter();
  const m = useMenu();
  const section = (q(router.query.section) === "DRINKS" ? "DRINKS" : "FOOD") as Section;
  const group = q(router.query.group);
  const soldOutView = q(router.query.state) === SOLD_OUT;
  const search = q(router.query.q).trim().toLowerCase();

  function go(next: Record<string, string>) {
    const query = { ...router.query, ...next };
    for (const k of Object.keys(query)) if (!query[k]) delete query[k];
    void router.replace({ pathname: "/manager/menu", query }, undefined, { shallow: true });
  }

  const sec = m.ws.data?.sections.find((s) => s.section === section);
  const groups = useMemo(() => sec?.groups ?? [], [sec]);
  const counts = useMemo(() => {
    const c: Record<Section, number> = { FOOD: 0, DRINKS: 0 };
    for (const i of m.ws.data?.items ?? []) c[i.section] += 1;
    return c;
  }, [m.ws.data]);
  const soldOutCount = (m.ws.data?.items ?? []).filter((i) => i.availability.state === "SOLD_OUT").length;

  const items = useMemo<WorkspaceItem[]>(() => {
    const all = m.ws.data?.items ?? [];
    if (search) return all.filter((i) => i.name.toLowerCase().includes(search));
    if (soldOutView) return all.filter((i) => i.availability.state !== "AVAILABLE");
    const inSection = all.filter((i) => i.section === section);
    if (!group) return inSection;
    const g = groups.find((x) => x.id === group);
    const ids = new Set(g?.itemIds ?? []);
    return inSection.filter((i) => ids.has(i.id));
  }, [m.ws.data, search, soldOutView, section, group, groups]);

  const [limit, setLimit] = useState(25);
  const shownItems = items.slice(0, limit);
  const more = items.length > shownItems.length ? <Button tone="tonal" onClick={() => setLimit(limit + 25)}>{`Show ${Math.min(25, items.length - shownItems.length)} more of ${items.length}`}</Button> : null;
  const title = search
    ? `“${q(router.query.q)}”`
    : soldOutView
      ? "Sold out and low"
      : group
        ? groups.find((g) => g.id === group)?.name ?? "Group"
        : `All ${SECTION_WORD[section].toLowerCase()}`;

  const open = (id: string) => void router.push(`/manager/menu/items/${id}`);
  const searchField = (phone: boolean) => (
    <div className={phone ? "" : "w-kit-search-w-lg"}>
      <Field label="Find an item" search ground={phone ? "page" : "card"} placeholder="Find an item" value={q(router.query.q)} onChange={(v) => go({ q: v })} size={phone ? "touch" : "laptop"} inputMode="search" />
    </div>
  );
  const newItem = <Button tone="filled" size="laptop" icon="plus" onClick={() => void router.push("/manager/menu/items/new")}>New item</Button>;

  return (
    <BackOfficeShell
      role="manager"
      laptopKey="menu"
      phoneKey="more"
      panel={{ trail: [{ label: "Menu", onClick: () => go({ group: "", state: "", q: "" }) }], title, meta: `${items.length} items`, actions: <>{searchField(false)}{newItem}</> }}
      phoneTitle="Menu"
      phoneSummary={`${title} · ${items.length} items`}
      onPhoneBack={() => void router.push("/manager/more")}
    >
      {(phone) => {
        if (m.ws.isError) return <Failed what="The menu" onRetry={() => void m.ws.refetch()} />;
        if (!m.ws.data || !m.rows.data || !m.groups.data) return <Skeleton rows={6} />;
        const sectionSeg = (
          <Segmented
            label="Food or drinks"
            fill
            value={section}
            onChange={(k) => go({ section: k, group: "", state: "", q: "" })}
            options={[
              { key: "FOOD", label: `Food · ${counts.FOOD}` },
              { key: "DRINKS", label: `Drinks · ${counts.DRINKS}` },
            ]}
          />
        );
        const empty = <Empty icon="search" line={search ? "Nothing on the menu matches. Try another word." : "No items here yet."} action={{ label: "New item", onClick: () => void router.push("/manager/menu/items/new") }} />;
        if (phone) {
          return (
            <>
              <Button tone="filled" icon="plus" onClick={() => void router.push("/manager/menu/items/new")}>New item</Button>
              {searchField(true)}
              {sectionSeg}
              <SelectInput
                label="Group"
                size="touch"
                value={soldOutView ? SOLD_OUT : group}
                onChange={(v) => (v === SOLD_OUT ? go({ state: SOLD_OUT, group: "" }) : go({ group: v, state: "" }))}
                options={[
                  { value: "", label: `All ${SECTION_WORD[section].toLowerCase()} · ${counts[section]}` },
                  ...groups.map((g) => ({ value: g.id, label: `${g.name} · ${g.itemIds.length}` })),
                  { value: SOLD_OUT, label: `Sold out and low · ${soldOutCount}` },
                ]}
              />
              <Card label="Items">
                {items.length === 0 ? empty : (
                  <RowGroup>
                    {shownItems.map((i) => {
                      const a = availabilityWord(i.availability);
                      return (
                        <Row
                          key={i.id}
                          title={i.name}
                          line={`${figure(toCents(i.price))} · ${SOLD_AS_WORD[m.byId.get(i.id)?.soldAs ?? "NOT_TRACKED"]}`}
                          trailing={<Pill tone={a.tone}>{a.word}</Pill>}
                          chevron
                          onClick={() => open(i.id)}
                        />
                      );
                    })}
                  </RowGroup>
                )}
              </Card>
              {more}
            </>
          );
        }
        return (
          <div className="grid grid-cols-4 items-start gap-kit-20">
            <Card label="Menu" size="laptop" padding="regular">
              <div className="flex flex-col gap-kit-12">
                <Text variant="cap" tone="muted" as="h2">Menu</Text>
                {sectionSeg}
                <div className="grid grid-cols-2 gap-kit-8">
                  <OptionTile label={`All · ${counts[section]}`} current={!group && !soldOutView && !search} onClick={() => go({ group: "", state: "", q: "" })} />
                  {groups.map((g) => (
                    <OptionTile key={g.id} label={`${g.name} · ${g.itemIds.length}`} current={group === g.id && !search} onClick={() => go({ group: g.id, state: "", q: "" })} />
                  ))}
                </div>
                <OptionTile label={`Sold out and low · ${soldOutCount}`} current={soldOutView && !search} onClick={() => go({ state: SOLD_OUT, group: "", q: "" })} />
              </div>
            </Card>
            <div className="col-span-3 flex flex-col gap-kit-12">
              <DataTable
                label="Items"
                onOpen={open}
                empty={empty}
                columns={[
                  { key: "name", label: "Item", span: 3, strong: true },
                  { key: "place", label: "Menu and group", span: 3 },
                  { key: "price", label: "Price, UGX", span: 2, align: "end" },
                  { key: "sold", label: "Sold as", span: 1 },
                  { key: "station", label: "Goes to", span: 1 },
                  { key: "today", label: "Today", span: 2 },
                ]}
                rows={shownItems.map((i) => {
                  const r = m.byId.get(i.id);
                  const a = availabilityWord(i.availability);
                  return {
                    id: i.id,
                    label: i.name,
                    cells: {
                      name: i.name,
                      place: placeOf(r ?? i, m.groupById),
                      price: figure(toCents(i.price)),
                      sold: SOLD_AS_WORD[r?.soldAs ?? "NOT_TRACKED"],
                      station: STATION_WORD[i.station ?? "NONE"] ?? "No station",
                      today: <Pill tone={a.tone}>{a.word}</Pill>,
                    },
                  };
                })}
              />
              <div className="flex flex-wrap items-center justify-between gap-kit-12"><Text variant="sup" tone="muted">{`Showing ${shownItems.length} of ${items.length}. Tap an item to open it; search looks across the whole menu.`}</Text>{more}</div>
            </div>
          </div>
        );
      }}
    </BackOfficeShell>
  );
}
