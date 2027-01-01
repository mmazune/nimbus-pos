import { JobRole, StaffAlertKind } from '@prisma/client';

/**
 * The table of docs/direction/04-alerts.md, as code. "A builder adds a kind only by
 * adding a row here first" (04): a kind is raised only if it has a row here.
 *
 * firstTold: the job roles told when it is raised. climbsTo: told as well once `climbAfterMin`
 * passes with the alert still open (null = it does not climb). section: the bottom-bar section
 * whose badge counts it. wired: whether an event raises it today; if not, `waitsFor` says what.
 */
export interface AlertKindRow {
  firstTold: JobRole[];
  climbsTo: JobRole[];
  climbAfterMin: number | null;
  section: 'Floor' | 'Kitchen' | 'Store' | 'Approvals' | 'Till' | 'Today';
  wired: boolean;
  waitsFor?: string;
  /**
   * T17 part 3: an alert that asks for mail. 'raised': its first audience is mailed when it is
   * raised; 'climbed': the people it climbs to are mailed when it climbs. Mailed by the clock's
   * job `alerts.climb` (AlertMailService), once per alert and step (the outbox key).
   */
  mail?: 'raised' | 'climbed';
}

const MGR: JobRole[] = ['MANAGER', 'OWNER'];

export const ALERT_KINDS: Record<StaffAlertKind, AlertKindRow> = {
  ITEM_LOW: {
    firstTold: ['WAITER', 'CHEF', 'BARTENDER'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Store',
    wired: true,
  },
  ITEM_SOLD_OUT: {
    firstTold: ['WAITER', 'CHEF', 'BARTENDER', ...MGR],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Floor',
    wired: true,
  },
  LINE_UNSENDABLE: {
    firstTold: ['WAITER'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Floor',
    wired: false,
    waitsFor:
      'a per-order view of unsent lines on sold-out items; the order payload already flags them (E2), the alert row waits for the order screen to need it (U2)',
  },
  STORE_LOW: {
    firstTold: ['CHEF', 'BARTENDER'],
    climbsTo: ['STOCK_MANAGER'],
    climbAfterMin: null,
    section: 'Store',
    wired: true,
  },
  REQUEST_WAITING: {
    firstTold: ['STOCK_MANAGER'],
    climbsTo: ['SUPERVISOR', ...MGR],
    climbAfterMin: 15,
    section: 'Store',
    wired: true,
  },
  REQUEST_SHORT: {
    firstTold: ['STOCK_MANAGER', ...MGR],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Store',
    wired: true,
  },
  TO_BUY: {
    firstTold: ['STOCK_MANAGER', ...MGR],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Store',
    wired: true,
  },
  STOCK_MISSING: {
    firstTold: MGR,
    climbsTo: [],
    climbAfterMin: null,
    section: 'Today',
    wired: true,
  },
  STOCK_NEGATIVE: {
    firstTold: ['STOCK_MANAGER'],
    climbsTo: MGR,
    climbAfterMin: 24 * 60,
    section: 'Store',
    wired: true,
  },
  WASTE_OVER_LIMIT: {
    firstTold: ['SUPERVISOR'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Approvals',
    wired: false,
    waitsFor:
      'a waste request that waits for an answer; today the supervisor PIN is typed on the spot (T6 D19), so nothing is left open to alert on',
  },
  COUNT_VARIANCE: {
    firstTold: MGR,
    climbsTo: [],
    climbAfterMin: null,
    section: 'Today',
    wired: true,
  },
  COST_CHANGED: {
    firstTold: ['ACCOUNTANT'],
    climbsTo: MGR,
    climbAfterMin: 7 * 24 * 60,
    section: 'Today',
    wired: true,
  },
  NO_COST: {
    firstTold: ['ACCOUNTANT'],
    climbsTo: MGR,
    climbAfterMin: 7 * 24 * 60,
    section: 'Today',
    wired: false,
    waitsFor:
      'the "No cost yet" list (phase 3) answers it on read; a row per item waits for a reason to push it',
  },
  TICKET_LATE: {
    firstTold: ['CHEF', 'WAITER'],
    climbsTo: ['SUPERVISOR'],
    climbAfterMin: null,
    section: 'Kitchen',
    wired: false,
    waitsFor: 'a red-time setting per station and a clock that looks at open tickets (U5)',
  },
  READY_WAITING: {
    firstTold: ['WAITER'],
    climbsTo: ['SUPERVISOR'],
    climbAfterMin: 6,
    section: 'Floor',
    wired: false,
    waitsFor: 'the same ticket clock as TICKET_LATE (U5)',
  },
  APPROVAL_WAITING: {
    firstTold: ['SUPERVISOR'],
    climbsTo: MGR,
    climbAfterMin: 3,
    section: 'Approvals',
    wired: true,
  },
  BOOKING_LATE: {
    firstTold: ['SUPERVISOR', 'WAITER'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Floor',
    wired: false,
    waitsFor: 'a clock over bookings; the bookings list already marks overdue on read (Prompt 4A)',
  },
  BOOKING_TABLE_BUSY: {
    firstTold: ['SUPERVISOR', 'WAITER'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Floor',
    wired: false,
    waitsFor: 'the same bookings clock (U4)',
  },
  BILL_CHANGED: {
    firstTold: ['CASHIER', 'WAITER'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Till',
    wired: true,
  },
  PAYMENT_PENDING: {
    firstTold: ['CASHIER'],
    climbsTo: ['SUPERVISOR'],
    climbAfterMin: 10,
    section: 'Till',
    wired: true,
  },
  TILL_DIFFERENCE: {
    firstTold: ['SUPERVISOR'],
    climbsTo: MGR,
    climbAfterMin: 3,
    section: 'Approvals',
    wired: true,
  },
  DAY_NOT_CLOSED: {
    firstTold: MGR,
    climbsTo: ['OWNER'],
    climbAfterMin: 6 * 60,
    section: 'Today',
    wired: true,
  },
  DEVICE_DOWN: {
    firstTold: ['SUPERVISOR'],
    climbsTo: ['SUPERVISOR'],
    climbAfterMin: null,
    section: 'Floor',
    wired: false,
    waitsFor: 'device heartbeats (E12)',
  },
  // L1 part 5: the nightly check (02:00 Kampala) added the lines up again and they differ from
  // the kept balances. The accountant and the owner are told; it stays until somebody looks.
  BOOKS_DIFFER: {
    firstTold: ['ACCOUNTANT', 'OWNER'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Today',
    wired: true,
    mail: 'raised',
  },
  // T17 part 0 (d): a hand entry, or its turning-back, above UGX 5,000,000 waits for the owner's
  // yes. Only the owner may answer it; it clears itself when the entry is posted.
  BOOKS_WAITS_FOR_YES: {
    firstTold: ['OWNER'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Approvals',
    wired: true,
  },
  // T17 part 0 (d): a locked month asked to be opened again, or a first day waiting to be
  // accepted. The owner and the accountant may answer (never the one who asked: the service
  // refuses it); it clears itself when the month is opened or the first day accepted or dropped.
  BOOKS_SECOND_PERSON: {
    firstTold: ['OWNER', 'ACCOUNTANT'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Approvals',
    wired: true,
  },
  // T17 part 1: a job that runs by itself stopped after its last try (the nightly check, the
  // climb, the digests, the kept totals ...). The manager sees it first; the owner after an hour.
  JOB_GAVE_UP: {
    firstTold: ['MANAGER'],
    climbsTo: ['OWNER'],
    climbAfterMin: 60,
    section: 'Today',
    wired: true,
    mail: 'climbed',
  },
  // T17 part 7: the nightly comparison found a measure's figure, its rows, its kept total or the
  // day-tax apart on a day. One alert per measure and day, to the owner and the accountant.
  MEASURES_DIFFER: {
    firstTold: ['OWNER', 'ACCOUNTANT'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Today',
    wired: true,
    mail: 'raised',
  },
  // T19 part 5 (V3-62): nobody answered for the climb's minutes and the supervisor holding a till
  // acted alone. On the owner's list until somebody above checks it.
  ACTED_ALONE: {
    firstTold: MGR,
    climbsTo: [],
    climbAfterMin: null,
    section: 'Approvals',
    wired: true,
  },
  // T19 part 7 (S-36, S-47): a person was stopped, let go or lost a right while working; their
  // tables, asks and till went to the supervisor on shift.
  HANDED_TO_YOU: {
    firstTold: ['SUPERVISOR', ...MGR],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Floor',
    wired: true,
  },
  // T21A part 3: who closes tonight is named, and told (the alert's payload names the person).
  DAY_CLOSER_NAMED: {
    firstTold: ['SUPERVISOR', ...MGR],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Today',
    wired: true,
  },
  // T21A part 4: the day closed (by itself, by the manager, or forced with two names).
  DAY_CLOSED: {
    firstTold: [...MGR, 'ACCOUNTANT'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Today',
    wired: true,
  },
  // T21A part 5: a paper waits for its checker (the alert's payload names the level).
  PAPER_TO_CHECK: {
    firstTold: ['SUPERVISOR', ...MGR],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Approvals',
    wired: true,
  },
  // T21A part 5: nobody read a paper in its hours: the next person up, and both see it moved.
  PAPER_CLIMBED: {
    firstTold: MGR,
    climbsTo: [],
    climbAfterMin: null,
    section: 'Approvals',
    wired: true,
  },
  // T21A part 5: a paper came back with a question, to its writer.
  PAPER_BACK: {
    firstTold: ['WAITER', 'CASHIER', 'SUPERVISOR', ...MGR],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Today',
    wired: true,
  },
  // T21A part 6: a late entry waits for its second person.
  LATE_ENTRY_WAITING: {
    firstTold: [...MGR, 'ACCOUNTANT'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Approvals',
    wired: true,
  },
  // T21A part 7 (G-94): days closed and not signed after 3 days; the owner is told once a day.
  DAYS_NOT_SIGNED: {
    firstTold: ['OWNER'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Today',
    wired: true,
  },
  // T21A part 4: something to follow up passed its date.
  FOLLOW_UP_LATE: {
    firstTold: MGR,
    climbsTo: [],
    climbAfterMin: null,
    section: 'Today',
    wired: true,
  },
  // T16B part 0g: a PIN that could not be carried here (the digits are somebody else's here).
  PIN_NOT_CARRIED: {
    firstTold: MGR,
    climbsTo: [],
    climbAfterMin: null,
    section: 'Today',
    wired: true,
  },
  // T16B part 1 (V3-104): the owner gave a right over a wall; told at once.
  RIGHT_OVER_WALL: {
    firstTold: ['OWNER', 'MANAGER'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Approvals',
    wired: true,
  },
  // T16B part 3 (V3-44): a dish's life, each step told to whoever takes the next one.
  DISH_TO_LOOK: {
    firstTold: ['HEAD_CHEF', 'HEAD_BARTENDER'],
    climbsTo: MGR,
    climbAfterMin: 24 * 60,
    section: 'Kitchen',
    wired: true,
  },
  DISH_SENT_BACK: {
    firstTold: ['CHEF', 'BARTENDER'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Kitchen',
    wired: true,
  },
  DISH_TO_WEIGH: {
    firstTold: ['HEAD_CHEF', 'HEAD_BARTENDER', 'STOCK_MANAGER', 'STORE_MANAGER'],
    climbsTo: MGR,
    climbAfterMin: 24 * 60,
    section: 'Kitchen',
    wired: true,
  },
  DISH_TO_PRICE: {
    firstTold: MGR,
    climbsTo: [],
    climbAfterMin: null,
    section: 'Approvals',
    wired: true,
  },
  PRICE_WAITS_FOR_OWNER: {
    firstTold: ['OWNER'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Approvals',
    wired: true,
    mail: 'raised',
  },
  RECIPE_COST_CHANGED: {
    firstTold: MGR,
    climbsTo: [],
    climbAfterMin: null,
    section: 'Approvals',
    wired: true,
  },
  // T16B parts 2 and 4: the kitchen's calls, told to the floor.
  STATION_CLOSED: {
    firstTold: ['WAITER', 'SUPERVISOR', 'CASHIER', ...MGR],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Floor',
    wired: true,
  },
  LAST_ORDERS: {
    firstTold: ['WAITER', 'SUPERVISOR', 'HOST'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Floor',
    wired: true,
  },
  DISH_FINISHED: {
    firstTold: ['WAITER', 'SUPERVISOR', 'CHEF', 'BARTENDER', ...MGR],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Floor',
    wired: true,
  },
  TICKET_FIRST: {
    firstTold: ['CHEF', 'BARTENDER', 'HEAD_CHEF', 'HEAD_BARTENDER'],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Kitchen',
    wired: true,
  },
  // T16B part 5: a stock act over its limit waits for a second name.
  STOCK_SECOND_NAME: {
    firstTold: ['STOCK_MANAGER', 'STORE_MANAGER', ...MGR],
    climbsTo: [],
    climbAfterMin: null,
    section: 'Store',
    wired: true,
  },
};

/** Who an open alert is for right now. */
export function audienceOf(kind: StaffAlertKind, climbed: boolean): Set<JobRole> {
  const row = ALERT_KINDS[kind];
  return new Set([...row.firstTold, ...(climbed ? row.climbsTo : [])]);
}
