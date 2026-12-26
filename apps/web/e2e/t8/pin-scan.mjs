// T8 Done-when 5 — "No screen, log or test output shows another person's PIN."
// Run inside e2e/t8/stack.sh, after the tests, so this venue's PINs are known (T5_SIGNIN, memory
// only). Scans every text file under reports/proof/T8, the test output under e2e/.evidence and the
// API log named in T8_API_LOG, and fails on any PIN of any person. Prints counts and file names
// only, never a PIN. Screens are covered in the specs themselves (page text checked per screen).
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const web = new URL("../..", import.meta.url).pathname;
const repo = join(web, "..", "..");
const pins = (process.env.T5_SIGNIN || "")
  .split(",")
  .map((e) => e.slice(e.indexOf("=") + 1).split("|")[2])
  .filter((p) => p && /^\d{6,8}$/.test(p));
if (pins.length === 0) {
  console.error("pin-scan: no PINs known (run inside e2e/t8/stack.sh)");
  process.exit(2);
}
const roots = [join(repo, "reports", "proof", "T8"), join(repo, "reports", "proof", "T11"), join(web, "e2e", ".evidence")];
const files = [];
const walk = (d) => {
  if (!existsSync(d)) return;
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    const s = statSync(p);
    if (s.isDirectory()) walk(p);
    else if (/\.(json|txt|md|log|html)$/.test(n)) files.push(p);
  }
};
roots.forEach(walk);
if (process.env.T8_API_LOG && existsSync(process.env.T8_API_LOG)) files.push(process.env.T8_API_LOG);
let hits = 0;
for (const f of files) {
  const t = readFileSync(f, "utf8");
  // A PIN counts only as a whole number on its own (not inside a longer id or a timestamp).
  const found = pins.filter((p) => new RegExp(`(^|[^0-9])${p}([^0-9]|$)`).test(t)).length;
  if (found) {
    hits += found;
    console.log(`pin-scan: ${found} PIN(s) in ${relative(repo, f)}`);
  }
}
console.log(`pin-scan: ${pins.length} PINs, ${files.length} files scanned, ${hits} found`);
process.exit(hits ? 1 : 0);
