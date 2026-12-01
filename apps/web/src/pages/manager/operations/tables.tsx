import type { GetServerSideProps } from "next";

/** Old route: the floor now lives at /manager/operations/floor (a table stays chosen). */
export const getServerSideProps: GetServerSideProps = async ({ query }) => {
  const tableId = typeof query.tableId === "string" ? `?tableId=${encodeURIComponent(query.tableId)}` : "";
  return { redirect: { destination: `/manager/operations/floor${tableId}`, permanent: false } };
};

export default function ManagerOperationsTablesPage() {
  return null;
}
