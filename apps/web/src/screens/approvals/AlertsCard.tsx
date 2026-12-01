/**
 * T11 phase 3 — what the alert engine tells a supervisor that is not an approval request:
 * a store request nobody answered for 15 minutes, mobile money not confirmed for 10, a store below
 * zero, a ticket or a booking running late (once those are wired). Each row says what and how long;
 * it goes away by itself when its cause is gone (the request answered, the payment confirmed).
 * Approval requests themselves (APPROVAL_WAITING, TILL_DIFFERENCE) are answered in RequestsCard above.
 */
import { Card, Pill, Row, RowGroup, Text } from "@/components/kit";
import { useMyAlerts, type StaffAlert } from "@/lib/alerts/alerts";

const ANSWERED_ABOVE = new Set(["APPROVAL_WAITING", "TILL_DIFFERENCE"]);

const KIND_WORD: Record<string, string> = {
  REQUEST_WAITING: "Store request waiting",
  PAYMENT_PENDING: "Mobile money not confirmed",
  STOCK_NEGATIVE: "Stock below zero",
  WASTE_OVER_LIMIT: "Take-out over the limit",
  TICKET_LATE: "Ticket late",
  READY_WAITING: "Food waiting",
  BOOKING_LATE: "Booking late",
  BOOKING_TABLE_BUSY: "Booked table in use",
  DEVICE_DOWN: "Device not answering",
};

function minutesSince(iso: string): string {
  const m = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  return m < 1 ? "just now" : `${m} min`;
}

export function supervisorAlerts(list: readonly StaffAlert[] | undefined): StaffAlert[] {
  return (list ?? []).filter((a) => a.section !== "Today" && !ANSWERED_ABOVE.has(a.kind) && a.kind !== "ITEM_SOLD_OUT");
}

export function AlertsCard() {
  const q = useMyAlerts();
  const rows = supervisorAlerts(q.data);
  if (!rows.length) return null;
  return (
    <Card padding="none" label="Also needs you">
      <div className="px-kit-16 pb-kit-4 pt-kit-14">
        <Text variant="cap" tone="muted">{`Also needs you · ${rows.length}`}</Text>
      </div>
      <RowGroup>
        {rows.map((a) => (
          <div key={a.id} data-supervisor-alert={a.kind}>
            <Row
              title={KIND_WORD[a.kind] ?? "Needs a look"}
              line={`${a.summary} · ${minutesSince(a.raisedAt)}`}
              trailing={<Pill tone={a.climbedAt ? "red" : "amber"}>{a.climbedAt ? "Passed to you" : "Open"}</Pill>}
            />
          </div>
        ))}
      </RowGroup>
    </Card>
  );
}
