// T8 — ask the API, as a person, what it answers. Run inside e2e/t8/stack.sh:
//   stack.sh node e2e/t8/probe.mjs supervisor1 GET /hr/employees?take=5  waiter1 GET /pos/orders?take=1
// Prints role, method, path, status and the top-level keys or the error code: never a body that
// could hold a secret, never a token, never a PIN.
const API = process.env.PW_API_URL;
const BRANCH = process.env.PW_BRANCH_ID;
const people = new Map(
  (process.env.T5_SIGNIN || "").split(",").filter(Boolean).map((e) => {
    const i = e.indexOf("=");
    const [email, password, pin] = e.slice(i + 1).split("|");
    return [e.slice(0, i), { email, password, pin }];
  }),
);
const tokens = new Map();
async function token(key) {
  if (tokens.has(key)) return tokens.get(key);
  const p = people.get(key);
  if (!p) throw new Error(`no person ${key}`);
  const res = p.pin
    ? await fetch(`${API}/api/auth/quick-pin-login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ branchId: BRANCH, pin: p.pin, platform: "POS_DESKTOP" }) })
    : await fetch(`${API}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: p.email, password: p.password }) });
  const j = await res.json();
  tokens.set(key, j.accessToken);
  return j.accessToken;
}
const args = process.argv.slice(2);
for (let i = 0; i + 2 < args.length + 1; i += 3) {
  const [key, method, path] = args.slice(i, i + 3);
  if (!path) break;
  const t = await token(key);
  const res = await fetch(`${API}/api${path}`, { method, headers: { authorization: `Bearer ${t}`, "x-branch-id": BRANCH, "content-type": "application/json" }, body: method === "GET" ? undefined : "{}" });
  const text = await res.text();
  let shape = "";
  try {
    const j = JSON.parse(text);
    shape = Array.isArray(j) ? `array(${j.length})` : j && typeof j === "object" ? (j.code || j.error ? `code=${j.code ?? ""} ${String(j.message ?? "").slice(0, 80)}` : `keys=${Object.keys(j).slice(0, 12).join(",")}`) : typeof j;
  } catch {
    shape = `text(${text.length})`;
  }
  console.log(`${key.padEnd(12)} ${method.padEnd(5)} ${path.padEnd(48)} ${res.status} ${shape}`);
}
