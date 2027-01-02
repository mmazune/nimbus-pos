import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/router";
import { useMemo } from "react";

import { shouldRetryApiRequest } from "@/lib/api/client";
import { useBackOffice } from "@/lib/backoffice/session";
import { fetchSupervisorFloorPlans, fetchSupervisorTables, type SupervisorFloorData } from "@/lib/supervisor/floor";
import { normalizeSupervisorFloorTables } from "@/lib/supervisor/floor-model";
import { fetchSupervisorReservations } from "@/lib/supervisor/reservations";
import { loadAllActiveOrders, loadAreas, loadFloorState } from "@/screens/floor/floor-data";
import { FloorScreen } from "@/screens/floor/FloorScreen";
import { OrderScreen } from "@/screens/order/OrderScreen";
import { errorWords } from "@/screens/shared/words";
import { usePhone } from "@/screens/backoffice/usePhone";
import { live } from "@/lib/api/live";

const VIEWER = { ownership: "names" as const };

/**
 * The manager's floor (R1, R11): the same Floor every role has, read the
 * way a supervisor reads it (names on tables, every area), and one tap on a
 * table opens the same order screen (T3, drawing Order-Laptop) with the
 * manager's rights. Only data loading lives here; screens/floor and
 * screens/order are mounted, never changed.
 */
export function ManagerFloorScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const s = useBackOffice();
  const phone = usePhone();
  const tableId = typeof router.query.tableId === "string" ? router.query.tableId : undefined;
  const key = ["backoffice", s.branchId, "manager-floor"];
  const floor = useQuery({
    queryKey: key,
    enabled: Boolean(s.token && s.branchId),
    queryFn: async (): Promise<SupervisorFloorData> => {
      const token = s.token as string;
      const branch = s.branchId as string;
      const [floorPlans, tables, activeOrders, reservations, areas, floorState] = await Promise.all([
        fetchSupervisorFloorPlans(token, branch),
        fetchSupervisorTables(token, branch),
        loadAllActiveOrders<SupervisorFloorData["activeOrders"][number]>(token, branch),
        fetchSupervisorReservations(token, branch, { pageSize: 200 }),
        loadAreas(token, branch),
        loadFloorState(token, branch),
      ]);
      return { floorPlans, tables, activeOrders, reservations: reservations.data || [], areas, floorState };
    },
    retry: shouldRetryApiRequest,
    staleTime: 15_000,
    ...live(30_000),
  });
  const tables = useMemo(
    () =>
      normalizeSupervisorFloorTables({
        tables: floor.data?.tables || [],
        activeOrders: floor.data?.activeOrders || [],
        reservations: floor.data?.reservations || [],
      }),
    [floor.data],
  );
  const selected = tables.find((t) => t.id === tableId) ?? null;

  const choose = (id: string | null) =>
    void router.replace({ pathname: "/manager/operations/floor", query: id ? { tableId: id } : {} }, undefined, { shallow: true, scroll: false });

  return (
    <>
      <FloorScreen
        role="supervisor"
        source={floor.data}
        readAt={floor.dataUpdatedAt}
        viewer={VIEWER}
        isLoading={floor.isLoading}
        error={floor.isError ? { title: "Could not load the floor", description: errorWords(floor.error) } : null}
        onRetry={() => void floor.refetch()}
        onOpenTable={(id) => choose(id)}
      />
      {selected ? (
        <OrderScreen
          key={selected.id}
          role="manager"
          frame={phone ? "touch" : "laptop"}
          trail="Floor"
          tableId={selected.id}
          tableLabel={selected.label}
          seats={selected.capacity}
          onClose={() => choose(null)}
          onChanged={() => void qc.invalidateQueries({ queryKey: key })}
        />
      ) : null}
    </>
  );
}
