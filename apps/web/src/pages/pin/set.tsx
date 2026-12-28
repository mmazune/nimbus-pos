import type { GetServerSideProps } from "next";

import { SetPinScreen } from "@/screens/lock/SetPinScreen";

export const getServerSideProps: GetServerSideProps = async () => ({ props: {} });

export default function Page() {
  return <SetPinScreen />;
}
