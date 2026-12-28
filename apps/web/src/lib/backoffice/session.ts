import { useAuth } from "@/lib/auth/AuthProvider";
import { getDisplayName, resolveDefaultMembership } from "@/lib/auth/role";

import { backOfficeRole, initialsOf, type BackOfficeRole } from "./role";

export type BackOfficeSession = {
  ready: boolean;
  signedIn: boolean;
  role: BackOfficeRole | null;
  token: string | null;
  branchId: string | null;
  branchName: string;
  name: string;
  initials: string;
  userId: string | null;
  permissions: ReadonlySet<string>;
};

/** Who is signed in, their branch and token: everything a back-office screen needs to ask the API. */
export function useBackOffice(): BackOfficeSession {
  const auth = useAuth();
  const user = auth.user;
  const membership = resolveDefaultMembership(user);
  const name = user ? getDisplayName(user) : "";
  return {
    ready: !auth.isLoading,
    signedIn: auth.isAuthenticated,
    role: backOfficeRole(user),
    token: auth.accessToken,
    branchId: membership?.branchId ?? user?.context.defaultBranchId ?? null,
    branchName: membership?.branchName ?? "",
    name,
    initials: initialsOf(name),
    userId: user?.id ?? null,
    permissions: new Set(user?.permissions ?? []),
  };
}
