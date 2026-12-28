// T10 — probe the endpoints the back office builds on, as each real role on the demo venue.
// Runs inside stack.sh (reads T10_SIGNIN from the environment; prints statuses and shapes, never a
// credential or a token).
//   node e2e/t10/probe.mjs <key> <METHOD> <path> [json-body]   … repeated groups separated by --
const api = process.env.PW_API_URL;
const branch = process.env.PW_BRANCH_ID;
const people = Object.fromEntries(
  (process.env.T10_SIGNIN || "").split(",").filter(Boolean).map((row) => {
    const [key, rest] = row.split("=");
    const [email, password, pin] = rest.split("|");
    return [key, { email, password, pin }];
  }),
);
const tokens = {};
async function token(key) {
  if (tokens[key]) return tokens[key];
  const p = people[key];
  const r = await fetch(`${api}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: p.email, password: p.password }),
  });
  const b = await r.json();
  if (!b.accessToken) throw new Error(`login ${key} ${r.status}`);
  tokens[key] = b.accessToken;
  return b.accessToken;
}
function shape(v, depth = 0) {
  if (v === null) return "null";
  if (Array.isArray(v)) return v.length ? `[${v.length}× ${shape(v[0], depth + 1)}]` : "[]";
  if (typeof v === "object") {
    if (depth > 2) return "{…}";
    return `{${Object.entries(v).slice(0, 18).map(([k, x]) => `${k}:${shape(x, depth + 1)}`).join(",")}}`;
  }
  if (typeof v === "string") return v.length > 30 ? `"${v.slice(0, 30)}…"` : JSON.stringify(v);
  return String(v);
}
const args = process.argv.slice(2);
const groups = [];
let cur = [];
for (const a of args) { if (a === "--") { groups.push(cur); cur = []; } else cur.push(a); }
if (cur.length) groups.push(cur);
for (const [key, method, path, body] of groups) {
  const r = await fetch(`${api}/api/${path}`, {
    method,
    headers: { authorization: `Bearer ${await token(key)}`, "x-branch-id": branch, "content-type": "application/json" },
    body: body || undefined,
  });
  const text = await r.text();
  let out;
  try { out = shape(JSON.parse(text)); } catch { out = text.slice(0, 200); }
  console.log(`${key} ${method} /api/${path} → ${r.status} ${out}`.slice(0, 1600));
}
