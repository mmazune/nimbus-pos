import Link from "next/link";
import { useState, type FormEvent } from "react";

import { NimbusLogomark } from "@/components/pos-shell/NimbusLogomark";
import { en } from "@/words/en";

import { KitIcon } from "../KitIcon";
import { FOCUS, MOTION } from "../states";

export type AppBarItem = { key: string; label: string; href: string };

export type AppBarProps = {
  /** Where the mark goes: the role's Today. */
  homeHref: string;
  /** At most five words (the drawings: Floor, Menu, Stock, Staff, More). */
  items: readonly AppBarItem[];
  currentKey?: string;
  branchName: string;
  initials: string;
  /** The person's name, for the avatar's accessible name. */
  personName: string;
  /** Search sends `?q=` to this route. */
  searchHref: string;
  searchPlaceholder?: string;
  alertsHref: string;
  alertsCount?: number;
  accountHref: string;
};

/**
 * The laptop top bar (drawings Manager-Today, Manager-Menu-List, Accountant-Costs):
 * 60 px navy, the mark and "Nimbus POS" to the role's Today, at most five menu
 * words with a 3 px rule under the current one, then search, the bell, the
 * branch and the person's initials.
 */
export function AppBar({
  homeHref,
  items,
  currentKey,
  branchName,
  initials,
  personName,
  searchHref,
  searchPlaceholder = en.frame.search,
  alertsHref,
  alertsCount,
  accountHref,
}: AppBarProps) {
  const [q, setQ] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    const value = q.trim();
    window.location.assign(value ? `${searchHref}?q=${encodeURIComponent(value)}` : searchHref);
  }
  return (
    <header data-operational-top-nav className="flex h-kit-app-bar flex-none items-center gap-kit-24 bg-kit-primary px-kit-24 font-kit text-kit-on-primary">
      <Link
        href={homeHref}
        className={`flex h-kit-target flex-none items-center gap-kit-12 rounded-kit-control text-kit-mark ${FOCUS}`}
        aria-label={en.app.today}
      >
        <span aria-hidden="true" className="flex h-kit-mark w-kit-mark items-center justify-center rounded-kit-badge bg-kit-card text-kit-primary"><NimbusLogomark size={20} aria-hidden /></span>
        <span className="whitespace-nowrap">{en.app.name}</span>
      </Link>
      <nav aria-label={en.app.main} className="flex h-full min-w-0 items-stretch gap-kit-8">
        {items.map((item) => {
          const on = item.key === currentKey;
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={on ? "page" : undefined}
              data-kit-section={item.key}
              className={[
                "relative flex items-center whitespace-nowrap rounded-kit-control px-kit-8 text-kit-nav",
                on ? "font-kit-extrabold text-kit-on-primary" : "text-kit-on-primary-muted hover:text-kit-on-primary",
                FOCUS,
                MOTION,
              ].join(" ")}
            >
              {item.label}
              {on ? <span aria-hidden="true" className="absolute inset-x-kit-8 bottom-kit-0 h-kit-rule bg-kit-card" /> : null}
            </Link>
          );
        })}
      </nav>
      <div className="ml-auto flex flex-none items-center gap-kit-16">
        <form role="search" onSubmit={submit} className="hidden lg:block">
          <label className="flex h-kit-target w-kit-search-w items-center gap-kit-10 rounded-kit-control bg-kit-primary-2 px-kit-14">
            <KitIcon name="search" size="inButton" />
            <span className="sr-only">{searchPlaceholder}</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-full min-w-0 flex-1 bg-kit-primary-2 text-kit-sup text-kit-on-primary outline-none placeholder:text-kit-on-primary-muted"
            />
          </label>
        </form>
        <Link
          href={alertsHref}
          aria-label={alertsCount ? en.nav.alertsCount(alertsCount) : en.nav.alerts}
          className={`relative flex h-kit-target w-kit-target items-center justify-center rounded-kit-full ${FOCUS}`}
        >
          <KitIcon name="alerts" />
          {alertsCount ? (
            <span
              aria-hidden="true"
              className="absolute right-kit-0 top-kit-0 inline-flex h-kit-badge-phone min-w-kit-badge-phone items-center justify-center rounded-kit-badge bg-kit-card px-kit-4 text-kit-badge-phone text-kit-primary"
            >
              {alertsCount}
            </span>
          ) : null}
        </Link>
        <span className="hidden whitespace-nowrap text-kit-sup text-kit-on-primary xl:inline">{branchName}</span>
        <Link
          href={accountHref}
          aria-label={`${personName}, my account`}
          className={`flex h-kit-target w-kit-target flex-none items-center justify-center rounded-kit-full ${FOCUS}`}
        >
          <span className="flex h-kit-avatar w-kit-avatar items-center justify-center rounded-kit-full bg-kit-card text-kit-avatar text-kit-primary">{initials}</span>
        </Link>
      </div>
    </header>
  );
}
