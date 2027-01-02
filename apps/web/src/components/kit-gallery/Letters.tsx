import { Text, type TextVariant } from "@/components/kit";
import { TextSizeSetting } from "@/components/kit/TextSizeSetting";
import { amount, day, hour, minutes, money, short } from "@/lib/format";
import { en } from "@/words/en";

/**
 * S0 part 2 in the gallery: the type styles at the three sizes of letters, the setting that changes
 * them on this machine, and the one function for each of money, hours and dates, with the largest sum.
 */
const STYLES: readonly TextVariant[] = ["title", "h", "row", "body", "sup", "small", "bar"];
const SIZES = (["s", "m", "l"] as const).map((k) => [k, en.frame.textSizes[k]] as const);

export function Letters() {
  return (
    <div className="flex flex-col gap-kit-24" data-kit-part="letters">
      <div className="flex flex-wrap items-center gap-kit-16">
        <TextSizeSetting />
      </div>
      <div className="grid gap-kit-16 md:grid-cols-3">
        {SIZES.map(([k, name]) => (
          <div key={k} data-text={k} className="flex min-w-0 flex-col gap-kit-8 rounded-kit-card bg-kit-card p-kit-16 shadow-kit-raised">
            <Text variant="cap" tone="muted">{name}</Text>
            {STYLES.map((s) => (
              <Text key={s} variant={s}>{`${s} · Table 24 waits 31 min`}</Text>
            ))}
          </div>
        ))}
      </div>
      <dl className="grid grid-cols-2 gap-kit-8 rounded-kit-card bg-kit-card p-kit-16 text-kit-sup text-kit-text shadow-kit-raised tabular-nums md:grid-cols-4">
        <dt className="text-kit-muted">money()</dt>
        <dd>{money("1234567890")}</dd>
        <dt className="text-kit-muted">amount()</dt>
        <dd>{amount("822000")}</dd>
        <dt className="text-kit-muted">short()</dt>
        <dd>{[short("182000"), short("12400000"), short("9000"), short("1234567890")].join(" · ")}</dd>
        <dt className="text-kit-muted">hour() · day()</dt>
        <dd>{`${hour("2026-12-26T17:12:00Z")} · ${day("2026-12-26T17:12:00Z")}`}</dd>
        <dt className="text-kit-muted">minutes()</dt>
        <dd>{`${minutes(31)} · ${minutes(65)}`}</dd>
      </dl>
    </div>
  );
}
