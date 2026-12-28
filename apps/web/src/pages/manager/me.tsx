import type { GetServerSideProps } from "next";

/** The manager's account lives in More (name, branch, sign out). Old links land there. */
export const getServerSideProps: GetServerSideProps = async () => ({ redirect: { destination: "/manager/more", permanent: false } });

export default function ManagerMePage() {
  return null;
}
