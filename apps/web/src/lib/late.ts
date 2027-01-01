/**
 * S0 part 4: how late a ticket or a table is, worked out in one place and in minutes. A part never
 * decides it; it is handed the answer. The rule is the drawing's (design/venue/house.js, line 72):
 *   first  made again, or marked "make this first"
 *   late   waited at least the longest usual time of its dishes plus the place's grace
 *   soon   waited at least that usual time
 *   new    two minutes or less
 *   wait   everything else
 */
export type Lane = "first" | "late" | "soon" | "wait" | "new";

export type LateInput = {
  /** Minutes since the ticket was sent. */
  waited: number;
  /** The longest usual time of the dishes still to make, in minutes. */
  usual: number;
  /** Minutes the place allows past the usual time before it is late (the kitchen, the bar). */
  grace: number;
  /** Made again, or marked to make first: no grace. */
  first?: boolean;
};

export function lane({ waited, usual, grace, first = false }: LateInput): Lane {
  if (!Number.isFinite(waited) || waited < 0) throw new Error("lane(): waited must be minutes, 0 or more");
  if (first) return "first";
  if (waited >= usual + grace) return "late";
  if (waited >= usual) return "soon";
  if (waited <= 2) return "new";
  return "wait";
}

/** The lanes of the board, left to right: late (with make-first), almost late, waiting, new. */
export const LANES: readonly { key: "late" | "soon" | "wait" | "new"; holds: readonly Lane[] }[] = [
  { key: "late", holds: ["first", "late"] },
  { key: "soon", holds: ["soon"] },
  { key: "wait", holds: ["wait"] },
  { key: "new", holds: ["new"] },
];

/** The order of the cooking: first, late, soon, wait, new; inside each the one that waited longest. */
export function byCooking<T extends { lane: Lane; waitedMin: number }>(list: readonly T[]): T[] {
  const rank: Record<Lane, number> = { first: 0, late: 1, soon: 2, wait: 3, new: 4 };
  return [...list].sort((a, b) => rank[a.lane] - rank[b.lane] || b.waitedMin - a.waitedMin);
}
