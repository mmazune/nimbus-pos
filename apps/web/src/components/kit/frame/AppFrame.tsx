import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";

import { useMenuPlace } from "@/lib/place";
import { densityOf, useBox, useShorten } from "@/lib/use-box";
import { en } from "@/words/en";

import { NimbusLogomark } from "@/components/pos-shell/NimbusLogomark";

import { BottomBar, TabBar } from "../BottomBar";
import { KitIcon } from "../KitIcon";
import { BarSearch } from "../TouchHeader";
import { RoundAction } from "../Button";
import type { KitSection } from "../sections";
import { FOCUS, TAP } from "../states";

/**
 * S0 part 3: the frame every new screen stands in (V3-51 to V3-53; drawing shell.js, right.js).
 * One page that fills the screen and grows with it, measured on its own box. The menu at the foot or at
 * the top by the machine's setting. The head says what matters in one sentence. The panel stands at the
 * right on a laptop and is a page of its own on a phone. The asks strip sits under the head.
 */
export type FramePanel = { title: string; line?: string; body: ReactNode; foot?: ReactNode; onClose: () => void };

export type AppFrameProps = {
  role: string;
  sections: readonly KitSection[];
  current: string;
  counts?: Readonly<Record<string, number>>;
  title: string;
  /** What matters now, in one sentence. */
  line?: string;
  /** At most two round actions on the right of the head. */
  actions?: ReactNode;
  onBack?: () => void;
  ground?: "stage" | "page";
  asks?: ReactNode;
  panel?: FramePanel | null;
  /** Fixed foot of the body (the one action foot); hidden while the keyboard is open. */
  foot?: ReactNode;
  /** screen: fills the window (100dvh); box: fills the box it is put in (the gallery's frames). */
  fills?: "screen" | "box";
  /** Where the mark goes (the role's home), and what the top menu shows at its right. */
  homeHref?: string;
  topEnd?: FrameTopEnd;
  children: ReactNode;
};

/** What the top menu shows at its right (drawing `.abar`): each piece only when the screen gives it. */
export type FrameTopEnd = {
  /** The venue this screen reads, and the switch to another (the drawing's "Tapas Downtown ▾"). */
  place?: { name: string; onSwitch: () => void };
  onSearch?: () => void;
  alerts?: { count: number; onOpen: () => void };
  person?: { name: string; role: string };
};

function TopMenu({ sections, current, homeHref, end }: { sections: readonly KitSection[]; current: string; homeHref: string; end?: FrameTopEnd }) {
  // Shortening order (app-shell 2.4): the person's role, then the search field's words, then the venue's name,
  // then the person's name gives way to their initials in a round chip, then the 32 px sides narrow to 16.
  const [ref, drop] = useShorten<HTMLElement>(5, `${sections.length}|${end?.place?.name}|${end?.person?.name}`);
  return (
    <nav ref={ref} aria-label={en.app.main} data-menu="top" className={["flex h-kit-app-bar flex-none items-stretch gap-kit-8 overflow-hidden bg-kit-primary font-kit text-kit-on-primary", drop < 5 ? "px-kit-32" : "px-kit-16"].join(" ")}>
      <Link href={homeHref} aria-label={en.app.home} className={["flex flex-none items-center pr-kit-10 text-kit-on-primary", FOCUS].join(" ")}>
        <NimbusLogomark size={30} aria-hidden />
      </Link>
      {end?.place ? (
        <button type="button" onClick={end.place.onSwitch} aria-label={en.frame.switchPlace(end.place.name)} className={["flex flex-none items-center gap-kit-4 whitespace-nowrap pr-kit-8 text-kit-nav font-kit-bold", FOCUS, TAP].join(" ")}>
          {drop < 3 ? end.place.name : null}
          <KitIcon name="caretDown" size="inButton" />
        </button>
      ) : null}
      {sections.map((s) => {
        const on = s.key === current;
        return (
          <Link
            key={s.key}
            href={s.href}
            aria-current={on ? "page" : undefined}
            className={["relative flex flex-none items-center whitespace-nowrap px-kit-14 text-kit-top-nav", on ? "font-kit-bold text-kit-on-primary" : "text-kit-on-primary-muted", FOCUS, TAP].join(" ")}
          >
            {s.label}
            {on ? <span aria-hidden="true" className="absolute inset-x-kit-14 bottom-kit-0 h-kit-top-rule rounded-t-kit-top-rule bg-kit-on-primary" /> : null}
          </Link>
        );
      })}
      <span className="min-w-0 flex-1" />
      {end?.onSearch ? (
        <span className="flex flex-none items-center">{drop < 2 ? <BarSearch label={en.frame.search} onClick={end.onSearch} /> : <RoundAction icon="search" label={en.frame.search} size="small" tone="bare" onClick={end.onSearch} />}</span>
      ) : null}
      {end?.alerts ? (
        <span className="relative flex flex-none items-center">
          <RoundAction icon="alerts" label={en.frame.alerts(end.alerts.count)} size="small" tone="bare" onClick={end.alerts.onOpen} />
          {end.alerts.count ? <span aria-hidden="true" className="absolute right-kit-0 top-kit-6 rounded-kit-full bg-kit-card px-kit-5 text-kit-badge tabular-nums text-kit-primary">{end.alerts.count}</span> : null}
        </span>
      ) : null}
      {end?.person ? (
        <span className="flex flex-none flex-col items-end justify-center whitespace-nowrap text-kit-sup text-kit-on-primary-muted">
          {drop < 4 ? (
            <b className="font-kit-bold text-kit-on-primary">{end.person.name}</b>
          ) : (
            <b aria-label={end.person.name} className="flex h-kit-avatar w-kit-avatar items-center justify-center rounded-kit-full bg-kit-primary-2 font-kit-bold text-kit-on-primary">
              {end.person.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2)}
            </b>
          )}
          {drop < 1 ? <span>{end.person.role}</span> : null}
        </span>
      ) : null}
    </nav>
  );
}

export function AppFrame({ role, sections, current, counts, title, line, actions, onBack, ground = "page", asks, panel, foot, fills = "screen", homeHref = "/", topEnd, children }: AppFrameProps) {
  const place = useMenuPlace(role);
  const [boxRef, box] = useBox<HTMLDivElement>();
  const phone = densityOf(box.width) === "phone";
  const wide = box.width >= 960;
  const stage = ground === "stage";
  const panelHead = useRef<HTMLHeadingElement>(null);

  // A panel that opens as its own page on a phone takes the focus to its title.
  useEffect(() => {
    if (panel && !wide) panelHead.current?.focus();
  }, [panel, wide]);

  const head = (t: string, l: string | undefined, back?: () => void, a?: ReactNode, ref?: typeof panelHead) => (
    <header
      data-frame="head"
      className={["flex flex-none items-center gap-kit-12 px-kit-16 py-kit-12", stage ? "bg-kit-stage text-kit-stage-ink" : "bg-kit-primary text-kit-on-primary"].join(" ")}
    >
      {back ? <RoundAction icon="back" label={en.frame.back} size="small" tone="bar" onClick={back} /> : null}
      <div className="min-w-0 flex-1">
        <h1 ref={ref} tabIndex={ref ? -1 : undefined} className={["outline-none", phone ? "text-kit-title" : "text-kit-title-lg"].join(" ")}>
          {t}
        </h1>
        {l ? <p className={["text-kit-sup", stage ? "text-kit-stage-ink-2" : "text-kit-on-primary-muted"].join(" ")}>{l}</p> : null}
      </div>
      {a}
    </header>
  );

  const alonePanel = panel && !wide;
  return (
    <div ref={boxRef} data-kit-part="app-frame" data-menu-place={place} className={["flex min-h-0 w-full flex-col overflow-hidden font-kit", fills === "screen" ? "h-dvh" : "h-full", stage ? "bg-kit-stage" : "bg-kit-page"].join(" ")}>
      {place === "top" ? <TopMenu sections={sections} current={current} homeHref={homeHref} end={topEnd} /> : null}
      {alonePanel ? head(panel.title, panel.line, panel.onClose, undefined, panelHead) : head(title, line, onBack, actions)}
      {!alonePanel && asks ? <div className="flex-none">{asks}</div> : null}
      <div className="flex min-h-0 flex-1">
        <main className={["flex min-h-0 min-w-0 flex-1 flex-col", alonePanel ? "hidden" : ""].join(" ")}>{children}</main>
        {panel ? (
          <aside
            aria-label={panel.title}
            data-frame="panel"
            className={[
              "flex min-h-0 flex-col bg-kit-card text-kit-page-ink",
              wide ? "w-kit-sheet-side flex-none shadow-kit-line-left" : "flex-1",
            ].join(" ")}
          >
            {wide ? (
              <div className="flex flex-none items-start gap-kit-12 px-kit-20 pb-kit-12 pt-kit-16">
                <div className="min-w-0 flex-1">
                  <h2 className="text-kit-h">{panel.title}</h2>
                  {panel.line ? <p className="text-kit-sup text-kit-page-ink-2">{panel.line}</p> : null}
                </div>
                <RoundAction icon="close" label={en.frame.close} size="small" tone="field" onClick={panel.onClose} />
              </div>
            ) : null}
            <div className={["min-h-0 flex-1 overflow-y-auto px-kit-20 pb-kit-16", wide ? "" : "pt-kit-12"].join(" ")}>{panel.body}</div>
            {panel.foot ? <div className="flex-none px-kit-20 pb-kit-16 pt-kit-12 shadow-kit-foot">{panel.foot}</div> : null}
          </aside>
        ) : null}
      </div>
      {foot && !alonePanel ? <div className="flex-none px-kit-16 pb-kit-12 pt-kit-8 shadow-kit-foot">{foot}</div> : null}
      {place === "foot" ? (
        <div className="flex-none">{phone ? <TabBar sections={sections} currentKey={current} counts={counts} /> : <BottomBar sections={sections} currentKey={current} counts={counts} />}</div>
      ) : null}
    </div>
  );
}
