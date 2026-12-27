import { ConflictException } from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { StoresService } from './stores.service';

/**
 * T15 (RF S6): the count close checks the limit and the manager's note on the lines as they are
 * under the count's lock. Emulated race: the lines read before the lock are small; a save that
 * landed in between makes one line 50,000 off. The close must refuse it, and post nothing.
 */
describe('count close, limit checked under the lock (RF S6)', () => {
  const ctx = { organizationId: 'org-1', branchId: 'branch-1' };
  const me = { id: 'u-1', permissions: [] as string[] };
  const before = [
    { inventoryItemId: 'item-1', savedAt: new Date(), value: new Decimal(100), difference: -10 },
  ];
  const after = [
    {
      inventoryItemId: 'item-1',
      savedAt: new Date(),
      value: new Decimal(-50000),
      difference: -5000,
    },
  ];

  function build(note: string | null) {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      stockCount: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest
          .fn()
          .mockResolvedValue({ managerNote: note, managerNoteById: null }),
      },
      stockCountLine: { findMany: jest.fn().mockResolvedValue(after) },
      inventoryItem: {
        findUniqueOrThrow: jest
          .fn()
          .mockResolvedValue({ id: 'item-1', costPerBase: new Decimal(10) }),
      },
      storeRequest: { findMany: jest.fn().mockResolvedValue([]), updateMany: jest.fn() },
    };
    const prisma = {
      stockCount: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'c-1',
          storeId: 's-1',
          status: 'OPEN',
          managerNote: null,
          managerNoteById: null,
          lines: before,
        }),
      },
      orgSettings: { findUnique: jest.fn().mockResolvedValue(null) },
      inventoryItem: {
        findUniqueOrThrow: jest
          .fn()
          .mockResolvedValue({ id: 'item-1', costPerBase: new Decimal(10) }),
      },
      stockMovement: { aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }) },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const stock = { move: jest.fn() };
    const audit = { log: jest.fn() };
    const svc = new StoresService(prisma as any, audit as any, {} as any, stock as any);
    return { svc, stock, tx };
  }

  it('a line that grew past the limit after the first check is refused for its note', async () => {
    const { svc, stock } = build(null);
    const err = await svc.closeCount(ctx as any, me as any, 'c-1').catch((e) => e);
    // first: nothing was posted without its note (the code before the fix posts it here)
    expect(stock.move).not.toHaveBeenCalled();
    expect(err).toBeInstanceOf(ConflictException);
    expect(err.getResponse()).toMatchObject({ code: 'NEEDS_MANAGER_NOTE' });
  });

  it('control: with the note written, the same lines post their difference', async () => {
    const { svc, stock } = build('Counted twice, rice spilt');
    await svc.closeCount(ctx as any, me as any, 'c-1').catch(() => undefined);
    expect(stock.move).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({
        amount: -5000,
        type: 'COUNT_ADJUST',
        note: 'Counted twice, rice spilt',
      }),
    );
  });
});
