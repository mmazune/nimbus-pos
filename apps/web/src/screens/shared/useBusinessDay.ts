/**
 * T14 — the business day the touch screens count "today" by: Kampala time, ending at the settings'
 * hour (5 when unset, as the server counts it). After midnight the night is still today: a calendar
 * day reset "sold today" to nothing at 00:00 (Team, Me) while the venue was still open.
 */
import { useQuery } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/AuthProvider";
import { businessDay, businessDayWindow } from "@/lib/backoffice/reports";

export function useBusinessDay() {
  const { accessToken, branchId } = useAuth();
  const q = useQuery({
    queryKey: ["settings", "day-ends", branchId],
    enabled: Boolean(accessToken && branchId),
    queryFn: () => apiRequest<{ businessDayEndsHour?: number | null }>("/api/settings", { token: accessToken as string, branchId: branchId as string }).catch(() => null),
    staleTime: 10 * 60_000,
  });
  const endsHour = q.data?.businessDayEndsHour ?? 5;
  const day = businessDay(endsHour);
  const window = businessDayWindow(day, endsHour);
  return { endsHour, day, startMs: Date.parse(window.from), ready: !q.isPending };
}
