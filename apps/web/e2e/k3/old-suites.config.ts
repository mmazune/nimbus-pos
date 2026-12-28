import base from "../../playwright.config";

/**
 * K3: the older suites whose files K3 changed (e2e/cashier-floor, e2e/supervisor-prompt3), on the demo venue.
 * They sign in with PW_<ROLE>_EMAIL / PW_<ROLE>_PASSWORD (the August seed's accounts by default). This maps the
 * venue's people onto those names in the runner's process only, from T5_SIGNIN (set by e2e/t8/stack.sh), so
 * the workers inherit them; nothing is written to a file or printed.
 *   loadmaster run browser -- -c e2e/k3/old-suites.config.ts e2e/cashier-floor/ e2e/supervisor-prompt3/
 */
const people = new Map(
  (process.env.T5_SIGNIN || "")
    .split(",")
    .filter(Boolean)
    .map((entry) => {
      const eq = entry.indexOf("=");
      const [email, password] = entry.slice(eq + 1).split("|");
      return [entry.slice(0, eq), { email, password }] as const;
    }),
);
for (const [role, key] of [["SUPERVISOR", "supervisor1"], ["WAITER", "waiter1"], ["CASHIER", "cashier1"], ["MANAGER", "manager1"]] as const) {
  const p = people.get(key);
  if (p) {
    process.env[`PW_${role}_EMAIL`] = p.email;
    process.env[`PW_${role}_PASSWORD`] = p.password;
  }
}

// Paths in a config are read from the config's own folder: the suites are one level up; output stays in
// e2e/.evidence (git ignores it), and only the line reporter runs (no HTML report folder here).
export default { ...base, testDir: "..", outputDir: "../.evidence/test-output-k3-old", reporter: [["line"]] };
