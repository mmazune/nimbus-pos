// J1 phase 3: "Used against sold" answered 0 kg mince for burgers that sold (T14 decision 24).
// Run inside J1's stack (a fresh Tapas Downtown): loadmaster run j1-probe -- e2e/j1/mince.probe.mjs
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
// Two burgers at 0.18 kg each, 5 % waste: the recipes say about 378 g.
if (!mince || !(Number(mince.recipesSay) > 0)) {
  console.log("RED: the recipes say 0 mince for burgers that sold");
  process.exit(1);
}
console.log("GREEN: the recipes count the mince the burgers used");
