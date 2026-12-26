import type { GetServerSideProps } from "next";

export const getServerSideProps: GetServerSideProps = async () => ({ redirect: { destination: "/owner/today", permanent: false } });

export default function OwnerIndexPage() {
  return null;
}
