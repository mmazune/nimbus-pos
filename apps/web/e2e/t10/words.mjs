// T10 — Done-when 4: the words no back-office screen may show. Used by the sweep and the specs.
export const ROUTES = {
  manager: "manager/overview manager/approvals manager/menu manager/menu/items/new manager/more manager/operations/floor manager/operations/orders manager/operations/reservations manager/reports manager/reports/runs manager/reports/waste manager/settings manager/settings?page=stations manager/settings?page=day manager/settings/floor manager/settings/general manager/staff/directory manager/staff/invitations manager/staff/leave manager/staff/shift-swaps manager/stock manager/stock/count manager/stock/receive manager/stock/stores manager/stock/to-buy manager/me manager/accounting/dashboard manager/accounting/bank/accounts manager/accounting/bank/reconciliation manager/accounting/bank/statements manager/accounting/closing/fiscal-periods manager/accounting/closing/period-close-runs manager/accounting/configuration/chart-of-accounts manager/accounting/configuration/cost-centres manager/accounting/configuration/posting-source-maps manager/accounting/configuration/tax-config manager/accounting/customers/accounts manager/accounting/customers/credit-notes manager/accounting/customers/invoices manager/accounting/journals manager/accounting/reporting/aged-payable manager/accounting/reporting/aged-receivable manager/accounting/reporting/budgets manager/accounting/reporting/demand-calendar manager/accounting/reporting/forecast manager/accounting/review/audit-trail manager/accounting/review/posting-errors manager/accounting/review/posting-runs manager/accounting/vendors/bills manager/accounting/vendors/credit-notes manager/accounting/vendors/payments manager/accounting/vendors/recurring manager/accounting/vendors/reminders manager/accounting/vendors/suppliers".split(" "),
  owner: "owner/today owner/branches owner/alerts owner/reports owner/more".split(" "),
  accountant: "accounting/today accounting/costs accounting/costs?view=no-cost accounting/stock-value accounting/purchases accounting/reports accounting/more".split(" "),
};

/** Each rule: a name and a pattern over the visible text. */
export const BANNED = [
  ["permission key", /\b[a-z]+(?::[a-z-]+){2,}\b/],
  ["route", /(?:^|\s)\/(?:api|manager|owner|accounting)\/[a-z]/m],
  ["API", /\bAPI\b/],
  ["stub", /\bstub\b/i],
  ["v1", /\bv1\b/i],
  ["finding code", /\b(?:PC|MP0|NG|OD|FU|C|B\d(?:\.\d)?|B5\.\d)-[A-Z]?\d+\b/],
  ["track", /\bTrack [A-Z]\d/],
  ["enum", /\b[A-Z]{3,}_[A-Z_]{3,}\b/],
  ["compensation", /\b(?:salary|compensation)\b/i],
];

export function findBanned(text) {
  const hits = [];
  for (const [name, re] of BANNED) {
    const m = text.match(re);
    if (m) hits.push(`${name}: “${text.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).replace(/\s+/g, " ")}”`);
  }
  return hits;
}
