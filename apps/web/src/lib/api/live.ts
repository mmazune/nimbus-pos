/**
 * S0 part 6: the one door for every live line (V3-86). A screen that wants to hear again about
 * something says so here, and nowhere else: `...live(15_000)` in a query, or `useEvery(ms, fn)` for a
 * clock. Today both ask again on a timer, exactly as the screens did before (the same intervals, the
 * same "not in the background"). Later the inside may listen instead (a stream, a socket, a queue on
 * the machine for T18A and T18B) without opening a screen: change `live` and `useEvery`, nothing else.
 * How (S0-D17): `live(ms)` keeps its signature; a listening inside returns `refetchInterval: false`
 * and calls queryClient.invalidateQueries for the query's key when the stream says it changed, with
 * the timer kept as the fallback while the stream is down.
 * `pnpm check:ui` fails on `refetchInterval` or `setInterval` anywhere outside this file.
 */
import { useEffect, useRef } from "react";

/**
 * How often a query hears again: a number of ms, false for never, or a function of the query that
 * answers either. The type of what is passed through is kept, so each query keeps its own typing.
 */
export function live<E>(every: E): { refetchInterval: E; refetchIntervalInBackground: false } {
  return { refetchInterval: every, refetchIntervalInBackground: false };
}

/** Calls `fn` every `ms` while mounted; `null` stops it. The last `fn` is always the one called. */
export function useEvery(ms: number | null, fn: () => void) {
  const saved = useRef(fn);
  saved.current = fn;
  useEffect(() => {
    if (ms === null) return;
    const t = window.setInterval(() => saved.current(), ms);
    return () => window.clearInterval(t);
  }, [ms]);
}
