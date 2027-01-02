import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";

import { FrameState } from "@/components/kit/frame/FrameState";
import { en } from "@/words/en";

/**
 * S0 part 6 (decision S0-D16): the app is plain files, so a page made per id (a branch, an order, a
 * report) has no file of its own. A plain folder server answers any unknown address with this page;
 * when the address is one of the id pages below it hands the address to the browser's router, which
 * opens that page with the id from the address, as before. Anything else is "no page here".
 */
const ID_PAGES: readonly RegExp[] = [
  /^\/accounting\/reports\/[^/]+\/?$/,
  /^\/owner\/branches\/[^/]+\/?$/,
  /^\/owner\/reports\/[^/]+\/?$/,
  /^\/manager\/approvals\/[^/]+\/?$/,
  /^\/manager\/reports\/[^/]+\/?$/,
  /^\/waiter\/orders\/[^/]+\/?$/,
  /^\/manager\/menu\/items\/[^/]+\/?$/,
  /^\/manager\/staff\/directory\/[^/]+\/?$/,
];

function isIdPage(path: string) {
  return ID_PAGES.some((r) => r.test(path));
}

export default function NotFoundPage() {
  const router = useRouter();
  const [handing, setHanding] = useState(true);
  useEffect(() => {
    const path = window.location.pathname;
    if (isIdPage(path) && router.pathname === "/404") {
      void router.replace(path + window.location.search + window.location.hash);
      return;
    }
    setHanding(false);
  }, [router]);
  return (
    <main className="flex min-h-screen items-center justify-center bg-kit-canvas p-kit-24 font-kit text-kit-text">
      <Head>
        <meta name="robots" content="noindex" />
      </Head>
      {handing ? <FrameState kind="loading" title={en.state.opening} /> : <FrameState kind="empty" title={en.state.notHere} body={en.state.notHereBody} />}
    </main>
  );
}
