import { useMemo } from "react";

import { useBoQuery } from "./api";

export type Employee = {
  id: string;
  userId: string | null;
  employeeCode?: string | null;
  firstName: string;
  lastName: string;
  phone?: string | null;
  email?: string | null;
  status: string;
  hireDate?: string | null;
  branchId?: string | null;
  position?: { title?: string | null; name?: string | null } | null;
};

/** "Amina K." — the short name every screen uses for staff. */
export function shortName(first?: string | null, last?: string | null): string {
  const f = (first || "").trim();
  const l = (last || "").trim();
  return l ? `${f} ${l[0]}.` : f || "Someone";
}

/** The branch's people (the safe projection; never `?view=full`), by user id, for names on rows. */
export function useStaffNames(enabled = true) {
  const q = useBoQuery<{ data: Employee[]; total: number }>(["staff", "list"], enabled ? "/api/hr/employees?take=100" : null);
  const byUser = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of q.data?.data ?? []) if (e.userId) m.set(e.userId, shortName(e.firstName, e.lastName));
    return m;
  }, [q.data]);
  return { query: q, byUser, name: (userId?: string | null) => (userId ? byUser.get(userId) ?? "Someone" : "Someone") };
}
