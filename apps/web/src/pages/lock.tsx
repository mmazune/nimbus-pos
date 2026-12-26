import type { GetServerSideProps } from "next";

import { LockScreen } from "@/screens/lock/LockScreen";

export const getServerSideProps: GetServerSideProps = async () => ({ props: {} });

export default function Page() {
  return <LockScreen />;
}
