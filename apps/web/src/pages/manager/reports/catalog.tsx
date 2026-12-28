import type { GetServerSideProps } from "next";

/** Replaced by Reports (T10). */
export const getServerSideProps: GetServerSideProps = async () => ({ redirect: { destination: "/manager/reports", permanent: false } });

export default function RedirectPage() {
  return null;
}
