import type { GetServerSideProps } from "next";

/** Replaced by Staff: Add a person (T10). Old links land there. */
export const getServerSideProps: GetServerSideProps = async () => ({ redirect: { destination: "/manager/staff/directory", permanent: false } });

export default function RedirectPage() {
  return null;
}
