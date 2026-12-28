import type { GetServerSideProps } from "next";

/**
 * Old route (K3 part 3): the cashier's queue retired into the Floor (open bills, Find bill, settle) and
 * Receipts (closed orders, receipt, refund). A bill or table named in the address stays chosen.
 */
export const getServerSideProps: GetServerSideProps = async ({ query }) => {
  const keep = new URLSearchParams();
  for (const key of ["orderId", "tableId"] as const) {
    const value = query[key];
    if (typeof value === "string" && value) keep.set(key, value);
  }
  const rest = keep.toString();
  return { redirect: { destination: `/cashier/floor${rest ? `?${rest}` : ""}`, permanent: false } };
};

export default function CashierQueuePage() {
  return null;
}
