import type { GetServerSideProps } from "next";

/** Replaced by a person's PIN card: Send a PIN reset (T10). */
export const getServerSideProps: GetServerSideProps = async () => ({ redirect: { destination: "/manager/staff/directory", permanent: false } });

export default function RedirectPage() {
  return null;
}
