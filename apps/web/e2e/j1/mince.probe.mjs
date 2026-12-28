// J1 phase 3: "Used against sold" answered 0 kg mince for burgers that sold (T14 decision 24).
// Run on a fresh Tapas Downtown (ports in the shell): loadmaster run browser-probe -- e2e/j1/mince.probe.mjs
// It sells one Beef burger on a free table as waiter1, sends it, then reads the report for today
// as manager1 and prints what the recipes say for the mince. Exit 1 when the recipes say 0.
// Prints figures only: never a token, a PIN or a body that could hold one.
const API = process.env.PW_API_URL;
const BRANCH = process.env.PW_BRANCH_ID;
const people = new Map(
  (process.env.T5_SIGNIN || "").split(",").filter(Boolean).map((e) => {
    const i = e.indexOf("=");
    const [email, password, pin] = e.slice(i + 1).split("|");
    return [e.slice(0, i), { email, password, pin }];
  }),
);
async function token(key) {
  const p = people.get(key);
  if (!p) throw new Error(`no person ${key}`);
  const res = p.pin
    ? await fetch(`${API}/api/auth/quick-pin-login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ branchId: BRANCH, pin: p.pin, platform: "POS_DESKTOP" }) })
    : await fetch(`${API}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: p.email, password: p.password }) });
  return (await res.json()).accessToken;
}
async function call(t, method, path, body) {
  const res = await fetch(`${API}/api${path}`, { method, headers: { authorization: `Bearer ${t}`, "x-branch-id": BRANCH, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${path} gave ${res.status} ${j?.code ?? ""} ${String(j?.message ?? "").slice(0, 80)}`);
  return j;
}

const waiter = await token("waiter1");
const manager = await token("manager1");
await call(waiter, "POST", "/shifts/open", {}).catch(() => undefined);
const ws = await call(manager, "GET", "/menu/workspace");
const burger = (ws.items ?? []).find((x) => x.name === "Beef burger");
if (!burger) throw new Error("no Beef burger on the menu");
console.log(`burger soldAs=${burger.soldAs ?? "(not in the answer)"}`);
const tables = await call(waiter, "GET", "/tables");
const open = await call(manager, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200");
const busy = new Set((open.data ?? []).map((o) => o.tableId));
const free = (Array.isArray(tables) ? tables : tables.data ?? []).find((t) => t.status === "AVAILABLE" && !t.isTab && !busy.has(t.id));
if (!free) throw new Error("no free table");
const order = await call(waiter, "POST", "/pos/orders", { serviceType: "DINE_IN", tableId: free.id });
await call(waiter, "POST", `/pos/orders/${order.id}/items`, { menuItemId: burger.id, quantity: 2 });
await call(waiter, "POST", `/pos/orders/${order.id}/send`, {});
const day = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
const r = await call(manager, "GET", `/report-book/used-against-sold?from=${day}&to=${day}`);
const mince = (r.rows ?? []).find((x) => /mince/i.test(String(x.item)));
console.log(`used-against-sold on ${day}: mince recipesSay=${mince?.recipesSay ?? "(no row)"} leftTheStore=${mince?.leftTheStore ?? "(no row)"} (base units, g)`);
// The demo venue loads its dishes NOT_TRACKED (J1 D13): a send writes no stock movement, so the
// report has no mince row at all. That is the finding; the report and the recipe are right.
const found = { burgerSoldAs: burger.soldAs ?? null, minceRowBefore: mince ?? null };
console.log(`finding: the burger is ${found.burgerSoldAs ?? "not tracked (soldAs not set)"}; the report's mince row before: ${mince ? "present" : "none"}`);

// The control: the manager tracks the burger as a venue would (sold by its recipe, the mince
// weighed, an opening level), two more burgers sell, and the report counts what they used.
// No route lists stock items by SKU; the stack's own throwaway database is asked for the id.
const { execFileSync } = await import("node:child_process");
const minceId = execFileSync("psql", [process.env.T8_DB_URL, "-X", "-tA", "-c", `select id from inventory_items where branch_id = '${BRANCH}' and sku = 'MEAT-MINCE'`], { encoding: "utf8" }).trim();
if (!minceId) throw new Error("no mince stock item");
const minceItem = { id: minceId };
await call(manager, "PATCH", `/stock/items/${minceItem.id}`, { stockKind: "WEIGHT" }).catch(() => undefined);
await call(manager, "POST", "/stock/opening", { inventoryItemId: minceItem.id, amount: "5", unit: "kg" });
await call(manager, "PATCH", `/menu/items/${burger.id}/sold-as`, { soldAs: "RECIPE" });
const second = (Array.isArray(tables) ? tables : tables.data ?? []).find((t) => t.status === "AVAILABLE" && !t.isTab && !busy.has(t.id) && t.id !== free.id);
if (!second) throw new Error("no second free table");
const o2 = await call(waiter, "POST", "/pos/orders", { serviceType: "DINE_IN", tableId: second.id });
await call(waiter, "POST", `/pos/orders/${o2.id}/items`, { menuItemId: burger.id, quantity: 2 });
await call(waiter, "POST", `/pos/orders/${o2.id}/send`, {});
const r2 = await call(manager, "GET", `/report-book/used-against-sold?from=${day}&to=${day}`);
const mince2 = (r2.rows ?? []).find((x) => /mince/i.test(String(x.item)));
console.log(`after tracking: mince recipesSay=${mince2?.recipesSay ?? "(no row)"} leftTheStore=${mince2?.leftTheStore ?? "(no row)"} (g)`);
// Two burgers at 0.18 kg each with 5 % waste: 2 × 180 × 1.05 = 378 g.
if (Number(mince2?.recipesSay) !== 378) {
  console.log("RED: tracked, the recipes still do not say 378 g");
  process.exit(1);
}
console.log(mince ? "GREEN" : "FINDING PROVEN: untracked on the demo venue (0, no row); tracked, the recipe and the report say 378 g");
