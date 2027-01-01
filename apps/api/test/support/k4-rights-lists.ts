// The two written lists the keys test reads.
// CODE_CHECKS: keys a service or controller checks in code (not by @Permissions). Each entry names
// the file and the literal or constant the check uses; the test reads that file and fails if the
// literal is not there, so the list cannot claim a check that does not exist.
// ROUTES_WITHOUT_KEY: every route that carries no @Permissions key, by pattern, with the reason it
// needs none. A route with no key that matches no line here fails the test.

export interface CodeCheck {
  key: string;
  file: string;
  /** The text in `file` that carries the check (the key itself, or the constant holding it). */
  needle: string;
  what: string;
}

export const CODE_CHECKS: CodeCheck[] = [
  {
    // T16B part 3: a one-night price is the manager's; the price route checks it in code.
    key: 'pos:menu:price:tonight',
    file: 'apps/api/src/modules/dishes/dishes.service.ts',
    needle: "!keys.includes('pos:menu:price:tonight')",
    what: 'POST /api/dishes/:id/prices with tonight: only the manager sets a one-night price',
  },
  {
    key: 'pos:day:force-close',
    file: 'apps/api/src/modules/day-close/days.service.ts',
    needle: "? ['pos:day:force-close']",
    what: 'T21A part 4: a forced close, with a second name by PIN and a why; each line left becomes a follow-up',
  },
  {
    key: 'pos:period:offline:accept-late',
    file: 'apps/api/src/modules/day-close/past-days.service.ts',
    needle: "LATE: 'pos:period:offline:accept-late'",
    what: 'T21A part 6: the second person who lets a late sale (an offline device) into a closed day',
  },
  {
    key: 'pos:perm:person:grant',
    file: 'apps/api/src/modules/rights/grants.service.ts',
    needle: "GRANT_KEY = 'pos:perm:person:grant'",
    what: 'T19: an extra without an end, or to anyone at any level below; without it only timed rights (pos:perm:temporary:grant)',
  },
  {
    key: 'pos:approvals:answer',
    file: 'apps/api/src/modules/approval-requests/approval-requests.service.ts',
    needle: "ANSWER_KEY = 'pos:approvals:answer'",
    what: 'Who may answer a request for approval (with a PIN or from Approvals)',
  },
  {
    key: 'pos:approvals:answer-manager',
    file: 'apps/api/src/modules/approval-requests/approval-requests.service.ts',
    needle: "ANSWER_MANAGER_KEY = 'pos:approvals:answer-manager'",
    what: "A request that climbed, or a refund after the day: a manager's",
  },
  {
    key: 'pos:cost:read',
    file: 'apps/api/src/modules/stock/report-book.service.ts',
    needle: "permissions.includes('pos:cost:read')",
    what: 'Cost columns of the stock reports are dropped without it',
  },
  {
    key: 'pos:hr:compensation:read',
    file: 'apps/api/src/modules/payroll/pay-privacy.ts',
    needle: "PAYROLL_AMOUNTS_RIGHT = 'pos:hr:compensation:read'",
    what: 'Pay amounts are masked without it',
  },
  {
    key: 'identity:user:write',
    file: 'apps/api/src/modules/auth/quick-pin.service.ts',
    needle: "permissions.includes('identity:user:write')",
    what: 'Who may set up a PIN for another person at the till',
  },
];

/**
 * Routes that carry no key, and why. `pattern` is matched against "METHOD /api/path" (the path as
 * Nest registers it, parameters as `:name`).
 */
export const ROUTES_WITHOUT_KEY: { pattern: RegExp; why: string }[] = [
  {
    pattern: /^GET \/api\/health$/,
    why: 'Health: no sign-in, no data (the hosting check calls it).',
  },
  {
    pattern:
      /^POST \/api\/auth\/(login|pin-login|quick-pin-login|refresh|logout|logout-all|forgot-password|reset-password|force-password-change|invitations\/accept|pin-setup|pin-setup\/check)$/,
    why: 'Signing in and out, and a person setting their own password or PIN: the caller has no rights yet, or acts only on their own account (a PIN is set or seen only by its owner).',
  },
  {
    pattern: /^GET \/api\/auth\/(me|sessions)$/,
    why: "The caller's own account and own sessions (identity:session:read is retired: it guarded no route).",
  },
  {
    pattern: /^GET \/api\/(me|orgs|orgs\/:orgId|branches|branches\/:branchId)$/,
    why: "The caller's own organisations and branches, by their own active memberships (getOrg, listBranches; getBranch since K4 D12). tenancy:branch:read is retired: every role held it.",
  },
  {
    pattern: /^GET \/api\/branch-test$/,
    why: "Answers only the caller's own id and branch context; it proves the branch guard (BranchContextGuard) and reads no data.",
  },
  {
    pattern: /^GET \/api\/payroll\/my-slips(\/:id)?$/,
    why: "Everyone's own payslips (T6 A1): the service reads only the caller's own; the branch-wide list needs pos:payroll:slips:read.",
  },
  {
    pattern: /^(GET \/api\/alerts\/(mine|needs-you|counts|kinds)|POST \/api\/alerts\/:id\/seen)$/,
    why: "The caller's own alerts, filtered in the service by their id and roles; kinds is a fixed list with no data.",
  },
  {
    pattern:
      /^(GET \/api\/approval-requests(\/:id)?|POST \/api\/approval-requests\/:id\/(decide|pin))$/,
    why: 'Checked in code (CODE_CHECKS): a person sees and takes a PIN for their own requests; seeing others and answering need pos:approvals:answer or pos:approvals:answer-manager.',
  },
  {
    pattern: /^GET \/api\/report-book(\/:key)?$/,
    why: 'Checked in code: each report needs its own key (REPORTS key2), refused with 403 NO_RIGHT; the list holds names only, and the screen shows a person only the ones they hold.',
  },
  {
    pattern: /^GET \/api\/stream\/(kds|payments)$/,
    why: "The branch's own kitchen board and payment updates on the devices of the branch (BranchContextGuard: the caller's own branch only). Every role on those screens is in that branch; the board and the bill are what they work from.",
  },
  {
    pattern: /^(GET|POST) \/api\/public\//,
    why: 'Guests with no sign-in: the public venue pages, holds and confirmations of bookings, and the checkout of a deposit. Payment callbacks there move money only from the intent, never the body (RF B1).',
  },
  {
    pattern: /^(POST \/api\/feedback\/public|GET \/api\/feedback\/public\/token\/:token)$/,
    why: 'A guest giving feedback with the one-time token on their receipt (pos:feedback:public:token:read is retired: no role reads it).',
  },
  {
    pattern: /^POST \/api\/webhooks\/(mtn|airtel)$/,
    why: "Mobile-money providers' callbacks: no user. The raw body is stored first; it only names the intent, the amount is the intent's own, and the status is fetched from the provider when its adapter is on (payments.service processWebhook, RF B1).",
  },
  {
    pattern: /^(GET \/api\/billing\/pesapal\/callback|POST \/api\/billing\/pesapal\/ipn)$/,
    why: "Pesapal's return and notice for the venue's own subscription: no user. The status is fetched from Pesapal server to server (billing-pesapal.service reconcileTransactionStatus), never read from the body.",
  },
];
