import { apiRequest } from "@/lib/api/client";

import type { ActiveShiftResponse, AuthMeResponse, LoginResponse } from "./types";

const POS_PLATFORM = "POS_DESKTOP";

export function loginWithPasswordRequest(email: string, password: string) {
  return apiRequest<LoginResponse>("/api/auth/login", {
    method: "POST",
    body: { email, password, platform: POS_PLATFORM },
  });
}

export function loginWithPinRequest(branchId: string, pin: string) {
  return apiRequest<LoginResponse>("/api/auth/quick-pin-login", {
    method: "POST",
    body: { branchId, pin, platform: POS_PLATFORM },
  });
}

/**
 * J1 (T15 R1): with a branch, the answer's roles and permissions are those that apply in that branch
 * (`X-Branch-Id`), never the token's union over every branch. Menus and buttons read only that answer.
 */
export function getMeRequest(token: string, branchId?: string | null) {
  return apiRequest<AuthMeResponse>("/api/auth/me", branchId ? { token, branchId } : { token });
}

export function logoutRequest(token: string) {
  return apiRequest<{ message: string }>("/api/auth/logout", {
    method: "POST",
    token,
  });
}

export function getActiveShiftRequest(token: string, branchId: string) {
  return apiRequest<ActiveShiftResponse>("/api/shifts/active", {
    token,
    branchId,
  });
}
