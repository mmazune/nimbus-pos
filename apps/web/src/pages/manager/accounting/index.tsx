/**
 * Accounting is a MODULE, not a single page, so its root sends the person to the first real surface,
 * as `/manager/operations`, `/manager/staff` and `/manager/reports` do. The address is in REDIRECTS,
 * src/lib/route-guard.tsx (S0 part 6).
 */
export default function ManagerAccountingIndexPage() {
  return null;
}
