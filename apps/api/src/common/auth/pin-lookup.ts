import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type Db = Pick<Prisma.TransactionClient, 'personPin' | 'user' | 'membership'>;
type Derive = (branchId: string, pin: string) => string;

/**
 * T16B part 0g: somebody who left holds no digits. A person whose account is stopped, or who has
 * no active place anywhere, frees their PIN for whoever asks next.
 */
async function hasLeft(db: Db, userId: string) {
  const u = await db.user.findUnique({ where: { id: userId }, select: { isActive: true } });
  if (!u?.isActive) return true;
  const m = await db.membership.findFirst({
    where: { userId, status: 'ACTIVE' },
    select: { id: true },
  });
  return !m;
}

/**
 * T21A part 1: the one way a PIN is found. A person has one PIN; each branch where they work has
 * its own lookup for it (HMAC of the branch and the digits, `person_pins`), so the same digits may
 * be somebody else's in another branch. A PIN set before T21A is found by the person's one old
 * lookup (`users.pin_lookup_hash`, made with the branch it was set at), until it is set again.
 * The caller still checks the digits against the person's own hash (bcrypt) and their state.
 */
export async function pinOwner(
  db: Db,
  derive: Derive,
  branchId: string,
  pin: string,
): Promise<string | null> {
  const lookupHash = derive(branchId, String(pin));
  const row = await db.personPin.findUnique({
    where: { branchId_lookupHash: { branchId, lookupHash } },
    select: { userId: true },
  });
  if (row) return row.userId;
  const old = await db.user.findUnique({
    where: { pinLookupHash: lookupHash },
    select: { id: true },
  });
  return old?.id ?? null;
}

/**
 * The branches where a person's PIN must be found: every branch they have a place in, active or
 * not (T16B part 0g: somebody who moves away and comes back is found by the PIN they have now),
 * and every branch that holds a lookup of theirs.
 */
async function branchesOf(db: Db, userId: string, also: string[] = []) {
  const [ms, pins] = await Promise.all([
    db.membership.findMany({ where: { userId }, select: { branchId: true, status: true } }),
    db.personPin.findMany({ where: { userId }, select: { branchId: true } }),
  ]);
  const active = ms.filter((m) => m.status === 'ACTIVE').map((m) => m.branchId);
  const all = [...also, ...ms.map((m) => m.branchId), ...pins.map((p) => p.branchId)];
  return {
    all: [...new Set(all.filter((b): b is string => !!b))],
    active: new Set([...also, ...active].filter((b): b is string => !!b)),
  };
}

/**
 * Whether these digits are somebody else's in this branch (never says whose). A leaver's digits
 * are not theirs any more: the old lookup is released, so the branch's one-lookup rule holds.
 */
async function takenHere(db: Db, derive: Derive, userId: string, branchId: string, pin: string) {
  const owner = await pinOwner(db, derive, branchId, pin);
  if (!owner || owner === userId) return false;
  if (!(await hasLeft(db, owner))) return true;
  await release(db, derive, owner, branchId, pin);
  return false;
}

/** T16B 0g: a leaver's lookup for these digits no longer finds anybody (never deleted). */
async function release(db: Db, derive: Derive, ownerId: string, branchId: string, pin: string) {
  const lookupHash = derive(branchId, String(pin));
  const row = await db.personPin.findUnique({
    where: { branchId_lookupHash: { branchId, lookupHash } },
    select: { id: true, userId: true },
  });
  if (row && row.userId === ownerId)
    await db.personPin.update({
      where: { id: row.id },
      data: { lookupHash: `released:${row.id}`, setHow: 'RELEASED' },
    });
  const old = await db.user.findUnique({
    where: { pinLookupHash: lookupHash },
    select: { id: true },
  });
  if (old && old.id === ownerId)
    await db.user.update({ where: { id: old.id }, data: { pinLookupHash: null } });
}

/**
 * T21A part 1: a person's one PIN, set at one branch, found at every branch where they work. A
 * clash inside a branch where they work now refuses the PIN, without saying whose or where. A
 * clash in a branch they have left for now is skipped and named (T16B 0g). Writes the lookups;
 * the caller writes the person's hash in the same transaction.
 */
export async function setPinLookups(
  db: Db,
  derive: Derive,
  userId: string,
  setAtBranchId: string,
  pin: string,
) {
  const { all, active } = await branchesOf(db, userId, [setAtBranchId]);
  for (const b of all)
    if (active.has(b) && (await takenHere(db, derive, userId, b, pin)))
      throw new ConflictException({ code: 'PIN_TAKEN', message: 'Choose a different PIN' });
  const notCarried: string[] = [];
  for (const b of all) {
    if (!active.has(b) && (await takenHere(db, derive, userId, b, pin))) {
      notCarried.push(b);
      continue;
    }
    const lookupHash = derive(b, String(pin));
    await db.personPin.upsert({
      where: { userId_branchId: { userId, branchId: b } },
      create: {
        userId,
        branchId: b,
        lookupHash,
        setHow: b === setAtBranchId ? 'SET' : 'CARRIED',
      },
      update: { lookupHash, setHow: b === setAtBranchId ? 'SET' : 'CARRIED', setAt: new Date() },
    });
  }
  return { branches: all, notCarried };
}

/**
 * T21A part 1: at a PIN sign-in, the PIN (just checked) is carried to every other branch where
 * the person works and has no lookup yet, where nobody else holds the same digits. A PIN set
 * before T21A thus becomes found everywhere by being used once.
 *
 * T16B part 0g: a branch where the digits are somebody else's is answered, so the person and
 * that branch's manager are told (T21A skipped it without a word).
 */
export async function carryPin(db: Db, derive: Derive, userId: string, pin: string) {
  const have = await db.personPin.findMany({
    where: { userId },
    select: { branchId: true, lookupHash: true },
  });
  const { active } = await branchesOf(db, userId);
  const notCarried: string[] = [];
  for (const b of active) {
    const lookupHash = derive(b, String(pin));
    const mine = have.find((h) => h.branchId === b);
    if (mine && mine.lookupHash === lookupHash) continue;
    if (await takenHere(db, derive, userId, b, pin)) {
      notCarried.push(b);
      continue;
    }
    const write = mine
      ? db.personPin.update({
          where: { userId_branchId: { userId, branchId: b } },
          data: { lookupHash, setHow: 'CARRIED', setAt: new Date() },
        })
      : db.personPin.create({ data: { userId, branchId: b, lookupHash, setHow: 'CARRIED' } });
    await write.catch((e: unknown) => {
      // Taken at the same moment by somebody else: named, as a clash is.
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
      notCarried.push(b);
    });
  }
  return notCarried;
}
