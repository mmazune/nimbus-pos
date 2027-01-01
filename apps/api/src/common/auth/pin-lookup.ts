import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type Db = Pick<Prisma.TransactionClient, 'personPin' | 'user' | 'membership'>;
type Derive = (branchId: string, pin: string) => string;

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

/** The branches a person works at in any business (where a PIN of theirs must be found). */
async function branchesOf(db: Db, userId: string, also: string[] = []) {
  const ms = await db.membership.findMany({
    where: { userId, status: 'ACTIVE' },
    select: { branchId: true },
  });
  return [...new Set([...also, ...ms.map((m) => m.branchId)])];
}

/** Whether these digits are somebody else's in this branch (never says whose). */
async function takenHere(db: Db, derive: Derive, userId: string, branchId: string, pin: string) {
  const owner = await pinOwner(db, derive, branchId, pin);
  return !!owner && owner !== userId;
}

/**
 * T21A part 1: a person's one PIN, set at one branch, found at every branch where they work. A
 * clash inside any of those branches refuses the PIN, without saying whose or where. Writes the
 * lookups; the caller writes the person's hash in the same transaction.
 */
export async function setPinLookups(
  db: Db,
  derive: Derive,
  userId: string,
  setAtBranchId: string,
  pin: string,
) {
  const branches = await branchesOf(db, userId, [setAtBranchId]);
  for (const b of branches)
    if (await takenHere(db, derive, userId, b, pin))
      throw new ConflictException({ code: 'PIN_TAKEN', message: 'Choose a different PIN' });
  for (const b of branches) {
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
  return branches;
}

/**
 * T21A part 1: at a PIN sign-in, the PIN (just checked) is carried to every other branch where
 * the person works and has no lookup yet, where nobody else holds the same digits. A PIN set
 * before T21A thus becomes found everywhere by being used once.
 */
export async function carryPin(db: Db, derive: Derive, userId: string, pin: string) {
  const have = await db.personPin.findMany({ where: { userId }, select: { branchId: true } });
  const missing = (await branchesOf(db, userId)).filter((b) => !have.some((h) => h.branchId === b));
  for (const b of missing) {
    if (await takenHere(db, derive, userId, b, pin)) continue;
    await db.personPin
      .create({
        data: { userId, branchId: b, lookupHash: derive(b, String(pin)), setHow: 'CARRIED' },
      })
      .catch((e: unknown) => {
        // Taken at the same moment by somebody else: left, as a clash is.
        if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
      });
  }
}
