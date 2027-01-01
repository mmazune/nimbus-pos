import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";

import { ApiError, apiRequest, shouldRetryApiRequest } from "@/lib/api/client";
import { refusalSentence } from "@/lib/api/refusals";

import { useBackOffice } from "./session";
import { live } from "@/lib/api/live";

/** Every back-office read is under this key, so a write can refresh only its own screen's data. */
export const BO = "backoffice";

/**
 * One read for a back-office screen: the signed-in person's token and branch,
 * a bounded retry, and `enabled` only once both are known.
 */
export function useBoQuery<T>(key: QueryKey, path: string | null, opts: { branchId?: string | null; refetchMs?: number } = {}) {
  const s = useBackOffice();
  const branchId = opts.branchId === undefined ? s.branchId : opts.branchId;
  return useQuery<T>({
    queryKey: [BO, branchId, ...key],
    enabled: Boolean(s.token && branchId && path),
    queryFn: ({ signal }) => apiRequest<T>(path as string, { token: s.token, branchId, signal }),
    retry: shouldRetryApiRequest,
    ...live(opts.refetchMs),
    staleTime: 10_000,
  });
}

export type BoWrite = { method: "POST" | "PUT" | "PATCH"; path: string; body?: unknown };

/** One write. On success it refreshes the keys it names (narrowly), never the whole cache. */
export function useBoWrite<T = unknown>(refresh: QueryKey[] = []) {
  const s = useBackOffice();
  const qc = useQueryClient();
  return useMutation<T, unknown, BoWrite>({
    mutationFn: (w) => apiRequest<T>(w.path, { method: w.method, body: w.body ?? {}, token: s.token, branchId: s.branchId }),
    onSuccess: async () => {
      await Promise.all(refresh.map((k) => qc.invalidateQueries({ queryKey: [BO, s.branchId, ...k] })));
    },
  });
}

/** The server's own words for a refusal, in plain language; never a code or a route. */
export function boError(error: unknown, fallback = "That did not save. Nothing was changed."): string {
  const said = refusalSentence(error);
  if (said) return said;
  if (error instanceof ApiError) {
    if (error.status === 403) return "You are not allowed to do this.";
    if (error.status === 404) return "This is no longer here. Refresh and try again.";
    const raw = (error.details as { message?: unknown } | undefined)?.message ?? error.message;
    const text = Array.isArray(raw) ? raw.join(". ") : typeof raw === "string" ? raw : "";
    if (text && !/\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b|[a-z]+:[a-z]+:|\/api|\bv1\b|\bstub\b|\bAPI\b|\b[A-Z]{4,}\b/.test(text) && text.length < 160) return text;
    if (error.status === 409) return "Someone changed this first. Refresh and try again.";
    if (error.status === 0 || error.status === undefined) return "The connection dropped. Nothing was changed; try again.";
  }
  return fallback;
}

/** The refusal's code, read only to choose plain words (e.g. NEEDS_MANAGER_NOTE); never shown. */
export function boCode(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  const d = error.details as { code?: unknown; error?: unknown; message?: unknown } | undefined;
  const c = d?.code ?? (typeof d?.message === "object" ? (d?.message as { code?: unknown })?.code : undefined);
  return typeof c === "string" ? c : null;
}

export function boDetails<T>(error: unknown): T | null {
  return error instanceof ApiError ? ((error.details as T) ?? null) : null;
}
