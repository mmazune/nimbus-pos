import type { GetServerSideProps } from "next";

import { ShiftStartScreen } from "@/screens/lock/ShiftStartScreen";

export const getServerSideProps: GetServerSideProps = async () => ({ props: {} });

export default function Page() {
  return <ShiftStartScreen />;
}
