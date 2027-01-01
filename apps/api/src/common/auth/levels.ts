import { JobRole } from '@prisma/client';

/**
 * RS12 (W5 §4, after Simphony): a person manages only people whose best level is a larger number
 * than their own. Owner 0, manager 1, accountant 2, supervisor and store people 3, cashier 4, the
 * floor and the kitchen 5. Outsiders (auditor) stand at 6: they manage nobody.
 */
export const LEVEL: Record<JobRole, number> = {
  OWNER: 0,
  MANAGER: 1,
  ACCOUNTANT: 2,
  SUPERVISOR: 3,
  STOCK_MANAGER: 3,
  STORE_MANAGER: 3,
  PROCUREMENT: 3,
  EVENT_MANAGER: 3,
  HEAD_CHEF: 3,
  HEAD_BARTENDER: 3,
  CASHIER: 4,
  WAITER: 5,
  BARTENDER: 5,
  CHEF: 5,
  HOST: 5,
  RUNNER: 5,
  AUDITOR: 6,
};

/** A person's best (smallest) level among the job roles they hold here; 9 with none. */
export function bestLevel(jobRoles: JobRole[]): number {
  return jobRoles.reduce((m, r) => Math.min(m, LEVEL[r] ?? 9), 9);
}

/** RS20: the longest a timed right may run, by the giver's best level. */
export function longestTimedMs(level: number): number | null {
  if (level === 0) return 90 * 24 * 3600_000;
  if (level === 1) return 30 * 24 * 3600_000;
  if (level <= 3) return 12 * 3600_000;
  return null;
}

/** RS7: whose only roles are these never hold buying, supplier, invoice or ledger rights. */
export const WALLED: JobRole[] = ['WAITER', 'CASHIER', 'SUPERVISOR'];
