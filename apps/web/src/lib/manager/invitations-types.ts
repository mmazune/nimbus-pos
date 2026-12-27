/**
 * Manager Invitations — types (Track B6, Path B / office staff onboarding).
 */

export type ManagerInvitationRow = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  roleId: string;
  branchId: string;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  expiresAt: string | null;
  acceptedAt: string | null;
  revokedAt: string | null;
  revokedReason: string | null;
  resendCount: number;
  lastResentAt: string | null;
  invitedById: string;
  createdAt: string | null;
};

export type ManagerInvitationCreateResult = {
  email: string;
  roleName: string | null;
  wasNewUser: boolean;
  status: "INVITED" | "ALREADY_MEMBER";
  // J1 (T15): no token and no temporary password are answered, kept or shown; the person
  // types their own password on the till (screens/manager/InvitationsScreen).
  expiresAt: string | null;
};
