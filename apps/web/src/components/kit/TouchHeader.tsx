import { en } from "@/words/en";

import { useShorten } from "@/lib/use-box";
import { RoundAction } from "./Button";
import { KitIcon } from "./KitIcon";
import { FOCUS, MOTION, TAP } from "./states";

export type SearchSize = "small" | "regular" | "large";
const SEARCH_W: Record<SearchSize, string> = {
  small: "w-kit-search-w-sm",
  regular: "w-kit-search-w",
  large: "w-kit-search-w-lg",
};

/** The search box in a navy bar. 44 px tall so it is a real target (the drawing's 40 is a picture). */
export function BarSearch({ label, size = "regular", onClick }: { label: string; size?: SearchSize; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "flex h-kit-target flex-none items-center gap-kit-8 rounded-kit-seg bg-kit-primary-2 px-kit-12 text-left text-kit-sup text-kit-on-primary-muted",
        SEARCH_W[size],
        "active:bg-kit-primary",
        FOCUS,
        MOTION,
        TAP,
      ].join(" ")}
    >
      <KitIcon name="search" size="inButton" />
      {label}
    </button>
  );
}

export type TouchHeaderProps = {
  title: string;
  /** e.g. "Main hall · 17 of 32 tables open · as at 19:42" */
  context?: string;
  /** Where the drawing has a search box; left out otherwise. */
  searchLabel?: string;
  searchSize?: SearchSize;
  onSearch?: () => void;
  person: { name: string; role: string; station?: string };
  onLock?: () => void;
  /** Where the mark goes: the role's home. */
  homeHref: string;
};

/** The 64 px header on touch terminals: mark, title, context, search, who is signed in, lock. */
export function TouchHeader({ title, context, searchLabel, searchSize = "regular", onSearch, person, onLock, homeHref }: TouchHeaderProps) {
  // When the row runs out of room (a small monitor, larger letters) it drops, in this order, the
  // station, the role, then the line of context: the title, search, name and lock always stay.
  const [ref, drop] = useShorten<HTMLElement>(3, `${title}|${context}|${person.name}|${person.role}|${person.station}`);
  const station = drop < 1 ? person.station : undefined;
  const role = drop < 2 ? person.role : undefined;
  context = drop < 3 ? context : undefined;
  return (
    <header ref={ref} className="flex h-kit-touch-header flex-none items-center gap-kit-20 bg-kit-primary px-kit-24 text-kit-on-primary font-kit">
      <a
        href={homeHref}
        aria-label={en.app.home}
        className={["flex h-kit-target w-kit-target flex-none items-center justify-center rounded-kit-control", FOCUS].join(" ")}
      >
        <span className="block h-kit-mark w-kit-mark rounded-kit-qty bg-kit-on-primary" aria-hidden="true" />
      </a>
      <h1 className="m-kit-0 whitespace-nowrap text-kit-h">{title}</h1>
      {context ? <span className="whitespace-nowrap text-kit-sup text-kit-on-primary-muted">{context}</span> : null}
      <span className="min-w-0 flex-1" />
      {searchLabel ? <BarSearch label={searchLabel} size={searchSize} onClick={onSearch} /> : null}
      <span className="whitespace-nowrap text-kit-sup text-kit-on-primary-muted">
        <b className="font-kit-bold text-kit-on-primary">{person.name}</b>
        {role ? ` · ${role}` : ""}
        {station ? ` · ${station}` : ""}
      </span>
      <RoundAction icon="lock" label={en.person.lockScreen} size="small" tone="bar" onClick={onLock} />
    </header>
  );
}

export type SlimHeaderProps = {
  /** The venue: "Tapas Downtown". */
  title: string;
  /** The terminal: "Terminal 01 · Main hall". */
  context?: string;
  /** The right end: the time and day. */
  end?: string;
};

/**
 * The slim navy header of the screens before anyone is signed in (Lock-PIN, PIN-Set-Own
 * decision 1): the mark, the venue and the terminal, the time. No sections, no lock.
 */
export function SlimHeader({ title, context, end }: SlimHeaderProps) {
  return (
    <header className="flex h-kit-touch-header flex-none items-center gap-kit-12 bg-kit-primary px-kit-16 text-kit-on-primary font-kit sm:gap-kit-20 sm:px-kit-24" data-slim-header>
      <span className="flex h-kit-target w-kit-target flex-none items-center justify-center" aria-label={en.app.name} role="img">
        <span className="block h-kit-mark w-kit-mark rounded-kit-qty bg-kit-on-primary" aria-hidden="true" />
      </span>
      <h1 className="m-kit-0 whitespace-nowrap text-kit-h">{title}</h1>
      {context ? <span className="hidden whitespace-nowrap text-kit-sup text-kit-on-primary-muted sm:inline">{context}</span> : null}
      <span className="min-w-0 flex-1" />
      {end ? <span className="hidden whitespace-nowrap text-kit-sup text-kit-on-primary-muted sm:inline">{end}</span> : null}
    </header>
  );
}
