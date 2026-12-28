import type { GetServerSideProps } from "next";

export const getServerSideProps: GetServerSideProps = async () => ({ redirect: { destination: "/accounting/today", permanent: false } });

export default function AccountingIndexPage() {
  return null;
}
