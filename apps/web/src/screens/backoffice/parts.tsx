import type { ReactNode } from "react";

import { Button, Card, KitIcon, Row, RowGroup, Text } from "@/components/kit";
import type { OperationalIconName } from "@/components/pos-shell/role-icons";

/** A card with a small capitals heading, rows inside (drawings: "NEEDS YOU", "HOW IT WAS PAID"). */
export function Section({ label, phone, children, action }: { label: string; phone: boolean; children: ReactNode; action?: ReactNode }) {
  return (
    <Card label={label} size={phone ? "touch" : "laptop"}>
      <div className="flex items-center justify-between gap-kit-12 px-kit-20 pt-kit-16">
        <Text variant="cap" tone="muted" as="h2">{label}</Text>
        {action}
      </div>
      <div className="pb-kit-8">{children}</div>
    </Card>
  );
}

export type Need = { key: string; icon: OperationalIconName; title: string; line: string; onClick?: () => void };

/** "Needs you": one row per thing that waits for this person; nothing when nothing waits. */
export function NeedsYou({ needs, phone, quiet }: { needs: readonly Need[]; phone: boolean; quiet: string }) {
  return (
    <Section label="Needs you" phone={phone}>
      {needs.length === 0 ? (
        <div className="px-kit-20 py-kit-12">
          <Text variant="body" tone="muted">{quiet}</Text>
        </div>
      ) : (
        <RowGroup>
          {needs.map((n) => (
            <Row key={n.key} icon={n.icon} title={n.title} line={n.line} chevron={Boolean(n.onClick)} onClick={n.onClick} />
          ))}
        </RowGroup>
      )}
    </Section>
  );
}

/** A label and a figure in a card row ("Cash · UGX 2,140,000"). */
export function MoneyLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-kit-12 px-kit-20 py-kit-10">
      <Text variant="sup" tone="muted">{label}</Text>
      <Text variant="body" strong>{value}</Text>
    </div>
  );
}

/** Loading: grey shapes in the final places, no spinner (State-List-Loading). */
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-kit-12 rounded-kit-card-lg bg-kit-card p-kit-20 shadow-kit-raised">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="block h-kit-qty rounded-kit-control bg-kit-neutral-t" />
      ))}
    </div>
  );
}

/** Error: what happened, what is safe, Try again (State-List-Error). */
export function Failed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <Card label="Could not load" padding="roomy">
      <div className="flex flex-col items-start gap-kit-12">
        <Text variant="row" as="h2">{what} could not be read</Text>
        <Text variant="sup" tone="muted">Nothing was changed. Check the connection and try again.</Text>
        <Button tone="tonal" icon="refresh" onClick={onRetry}>Try again</Button>
      </div>
    </Card>
  );
}

/** Empty: a 72 px tinted circle, one line why, one way forward (State-List-Empty). */
export function Empty({ icon, line, action }: { icon: OperationalIconName; line: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="flex flex-col items-center gap-kit-12 px-kit-20 py-kit-24 text-center">
      <span className="flex h-kit-action w-kit-action items-center justify-center rounded-kit-full bg-kit-tonal text-kit-primary">
        <KitIcon name={icon} size="bar" />
      </span>
      <Text variant="body" tone="muted" align="center">{line}</Text>
      {action ? <Button tone="tonal" onClick={action.onClick}>{action.label}</Button> : null}
    </div>
  );
}

