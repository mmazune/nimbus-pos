import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma';
import { clock } from '../../common/clock';
import { whatIsLeft, LeftKind } from '../../common/day/what-is-left';
import { endsHourHere } from '../../common/day/day-here';

type Ctx = { organizationId: string; branchId: string };

export interface OpenItem {
  kind: 'ACTED_ALONE' | 'ASK' | 'TILL' | 'BILL' | 'NOT_SENT' | 'GOODS' | 'ON_SHIFT';
  id: string;
  what: string;
  personId: string | null;
  person: string | null;
  page: string;
  since: string;
}

/** T19's words for the lines of T21A's one list. */
const TONIGHT: Partial<Record<LeftKind, OpenItem['kind']>> = {
  ACTED_ALONE: 'ACTED_ALONE',
  ASK_WAITING: 'ASK',
  TILL_NOT_COUNTED: 'TILL',
  OPEN_TABLE: 'BILL',
  UNSENT_LINE: 'NOT_SENT',
  REQUEST_ON_ITS_WAY: 'GOODS',
  ON_SHIFT: 'ON_SHIFT',
};
const FIRST: OpenItem['kind'][] = ['ACTED_ALONE', 'ASK', 'TILL', 'BILL', 'NOT_SENT', 'GOODS', 'ON_SHIFT'];

/**
 * T19 part 9, T21A part 3: what is open tonight, each with its person and its page, is now a
 * view of the one list of what is left (`whatIsLeft`, which the close reads too). Lone acts not
 * yet checked come first (V3-62), then asks, tills, bills, lines not sent (one line a bill),
 * goods issued and not signed for, and the people on shift. It shows no amounts.
 */
@Injectable()
export class OpenTonightService {
  constructor(private readonly prisma: PrismaService) {}

  async list(ctx: Ctx) {
    const E = await endsHourHere(this.prisma, ctx.organizationId);
    const lines = await this.prisma.$transaction((tx) => whatIsLeft(tx, ctx, { day: null, endsHour: E }));
    const items: OpenItem[] = [];
    const unsentOf = new Map<string, { n: number; at: string; line: (typeof lines)[number] }>();
    const billOf = new Map<string, string>();
    for (const l of lines) if (l.kind === 'OPEN_TABLE') billOf.set(l.page, l.subjectId);
    for (const l of lines) {
      const kind = TONIGHT[l.kind];
      if (!kind || (l.kind === 'TILL_NOT_COUNTED' && !l.summary.endsWith('counted'))) continue;
      if (l.kind === 'UNSENT_LINE') {
        const billId = billOf.get(l.page) ?? l.page;
        const had = unsentOf.get(billId);
        if (had) {
          had.n += 1;
          if (l.since < had.at) had.at = l.since;
        } else unsentOf.set(billId, { n: 1, at: l.since, line: l });
        continue;
      }
      items.push({
        kind,
        id: l.subjectId,
        what: l.summary,
        personId: l.personId,
        person: l.person,
        page: l.page,
        since: l.since,
      });
    }
    for (const [billId, u] of unsentOf) {
      items.push({
        kind: 'NOT_SENT',
        id: billId,
        what: `${u.n} lines not sent`,
        personId: u.line.personId,
        person: u.line.person,
        page: u.line.page,
        since: u.at,
      });
    }
    items.sort((a, b) => FIRST.indexOf(a.kind) - FIRST.indexOf(b.kind) || a.since.localeCompare(b.since));
    const count: Record<string, number> = {};
    for (const i of items) count[i.kind] = (count[i.kind] ?? 0) + 1;
    return { at: clock.now().toISOString(), count, items };
  }
}
