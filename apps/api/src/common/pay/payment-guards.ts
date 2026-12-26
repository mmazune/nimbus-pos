import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

/**
 * T13 (RT9 F7, F8): a mobile-money payment waiting on a bill is money already asked of the
 * guest. While one waits, the bill is not closed, voided, walked out or paid another way: the
 * cashier confirms it (enters the reference) or changes its method first.
 */
export async function assertNoPendingPayment(tx: Tx, orderId: string) {
  const waiting = await tx.payment.count({ where: { orderId, status: 'PENDING' } });
  if (waiting > 0) {
    throw new ConflictException({
      code: 'PAYMENT_PENDING',
      message: 'A payment is waiting on this bill. Confirm it or change its method first.',
    });
  }
}

/**
 * T13 (RT9 F8): a mobile-money, card or bank reference confirms one payment in a branch. Two
 * uses of the same reference at once take the same advisory lock, so only one passes.
 */
export async function assertReferenceFree(
  tx: Tx,
  branchId: string,
  reference: string,
  exceptPaymentId?: string,
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`payref:${branchId}:${reference}`}))`;
  const used = await tx.payment.count({
    where: {
      branchId,
      externalTransactionId: reference,
      status: { in: ['COMPLETED', 'REFUNDED'] },
      ...(exceptPaymentId ? { id: { not: exceptPaymentId } } : {}),
    },
  });
  if (used > 0) {
    throw new ConflictException({
      code: 'REFERENCE_USED',
      message: 'This reference already confirmed another payment',
    });
  }
}
