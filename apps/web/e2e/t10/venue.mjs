// T10 — the demo venue through its own API, as each real role (reads T10_SIGNIN; never prints a
// credential or token). Shared by probe scripts and the Playwright specs' setup.
export const api = process.env.PW_API_URL;
export const branch = process.env.PW_BRANCH_ID;

export const people = Object.fromEntries(
  (process.env.T10_SIGNIN || "").split(",").filter(Boolean).map((row) => {
    const [key, rest] = row.split("=");
    const [email, password, pin] = rest.split("|");
    return [key, { key, email, password, pin }];
  }),
);

const tokens = {};
export async function token(key) {
  if (tokens[key]) return tokens[key];
  const p = people[key];
  if (!p) throw new Error(`no such person ${key}`);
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

/** One call; returns {status, body}. Throws on 5xx so a broken stack is loud. */
export async function call(key, method, path, body, again = true) {
  const r = await fetch(`${api}/api/${path}`, {
    method,
    headers: { authorization: `Bearer ${await token(key)}`, "x-branch-id": branch, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (r.status === 401 && again) {
    delete tokens[key];
    return call(key, method, path, body, false);
  }
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = text; }
  if (r.status >= 500) throw new Error(`${method} ${path} → ${r.status} ${text.slice(0, 300)}`);
  return { status: r.status, body: json };
}

export async function ok(key, method, path, body) {
  const res = await call(key, method, path, body);
  if (res.status >= 300) throw new Error(`${key} ${method} ${path} → ${res.status} ${JSON.stringify(res.body).slice(0, 300)}`);
  return res.body;
}

export function shape(v, depth = 0) {
  if (v === null) return "null";
  if (Array.isArray(v)) return v.length ? `[${v.length}× ${shape(v[0], depth + 1)}]` : "[]";
  if (typeof v === "object") {
    if (depth > 3) return "{…}";
    return `{${Object.entries(v).slice(0, 24).map(([k, x]) => `${k}:${shape(x, depth + 1)}`).join(",")}}`;
  }
  if (typeof v === "string") return v.length > 40 ? `"${v.slice(0, 40)}…"` : JSON.stringify(v);
  return String(v);
}

/** A till short by `short` UGX, closed by a cashier: a TILL_VARIANCE request for a supervisor, climbing to managers. */
export async function tillShort(cashier = "cashier2", short = 20000) {
  await call("manager1", "PATCH", "settings", { approvalClimbMinutes: 0 });
  const shift = await call(cashier, "POST", "shifts/open", {});
  const till = await ok(cashier, "POST", "tills/open", { tillCode: `T10-${Date.now() % 100000}`, openingFloat: 50000 });
  const rec = await ok(cashier, "POST", `tills/${till.id}/reconcile`, { countedCash: 50000 - short, varianceReason: "Counted at close" });
  return { shift: shift.status, till, rec };
}
