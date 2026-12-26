import type { GetServerSideProps } from "next";

export const getServerSideProps: GetServerSideProps = async () => ({ redirect: { destination: "/store/requests", permanent: false } });

export default function Page() {
  return null;
}
