import type { AuthMeResponse } from "@/lib/auth/types";

/**
 * The three back-office roles (R13): manager, owner, accountant. Each signs in
 * and lands on its own Today. Read from the role the API returns, never from a
 * permission key.
 */
export type BackOfficeRole = "manager" | "owner" | "accountant";

export function backOfficeRole(user: AuthMeResponse | null): BackOfficeRole | null {
  if (!user) return null;
  const names = user.roles.flatMap((r) => [r.jobRole?.toUpperCase(), r.name?.toUpperCase()]);
  if (names.includes("OWNER")) return "owner";
  if (names.includes("MANAGER")) return "manager";
  if (names.includes("ACCOUNTANT")) return "accountant";
  return null;
}

export const TODAY_PATH: Record<BackOfficeRole, string> = {
  manager: "/manager/overview",
  owner: "/owner/today",
  accountant: "/accounting/today",
};

export function initialsOf(name: string): string {
  const parts = name.replace(/[^\p{L}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}
