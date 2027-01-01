import { en } from "@/words/en";

import { FOCUS, TAP } from "../states";

/**
 * S0 part 3: the strip for what somebody asked (drawing shell.js "asked" line, V3-58). Each ask says who
 * was asked, what, and where it stands; a tap opens it. The strip takes plain data and calls back.
 */
export type Ask = { id: string; who: string; what: string; state: "waiting" | "yes" | "no"; at: string };

export function AsksStrip({ asks, onOpen }: { asks: readonly Ask[]; onOpen?: (id: string) => void }) {
  if (!asks.length) return null;
  return (
    <div role="region" aria-label={en.frame.asked} data-kit-part="asks-strip" className="flex flex-wrap gap-kit-8 bg-kit-page-tint px-kit-16 py-kit-8 font-kit">
      {asks.map((a) => (
        <button
          key={a.id}
          type="button"
          onClick={() => onOpen?.(a.id)}
          className={[
            "flex min-h-kit-target max-w-full items-center gap-kit-8 rounded-kit-control px-kit-12 py-kit-4 text-left text-kit-sup",
            a.state === "waiting" ? "bg-kit-amber-t text-kit-amber" : a.state === "yes" ? "bg-kit-green-t text-kit-green" : "bg-kit-red-t text-kit-red",
            FOCUS,
            TAP,
          ].join(" ")}
        >
          <b className="flex-none whitespace-nowrap">{a.state === "waiting" ? en.frame.askedOf(a.who) : en.frame.answered(a.who, a.state === "yes")}</b>
          <span className="min-w-0 break-words">{a.what}</span>
          <small className="flex-none tabular-nums">{a.at}</small>
        </button>
      ))}
    </div>
  );
}
