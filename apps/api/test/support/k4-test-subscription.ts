// K4 part 6: the billing and HMS specs (quarantined since T6) need a Nimbus plan and a
// subscription for the organisation they test, and no seed has ever made one. Seeding Nimbus's
// plans would mean inventing prices, so the specs make their own: a test plan at price 0 with
// high limits, named as a test, and a subscription for the organisation, only when it has none.
// The returned function removes both again, so the specs that run after see the database as it
// was. Test fixtures on the throwaway database only.
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../src/common/prisma';

export async function testSubscription(
  prisma: PrismaService,
  orgId: string,
  label: string,
): Promise<() => Promise<void>> {
  const existing = await prisma.subscription.findUnique({ where: { orgId } });
  if (existing) return async () => undefined;
  const now = new Date();
  const plan = await prisma.plan.create({
    data: {
      code: `e2e-${label}-${now.getTime()}`,
      name: `E2E test plan (${label}), not a Nimbus price`,
      status: 'ACTIVE',
      priceMonthly: new Prisma.Decimal(0),
      priceAnnual: new Prisma.Decimal(0),
      maxBranches: 1000,
      maxUsers: 10000,
      maxApiKeys: 100,
      webhooksEnabled: true,
      maxWebhookEndpoints: 100,
      analyticsEnabled: true,
      franchiseEnabled: true,
    },
  });
  const sub = await prisma.subscription.create({
    data: {
      orgId,
      planId: plan.id,
      status: 'ACTIVE',
      currentPeriodStart: now,
      currentPeriodEnd: new Date(now.getTime() + 30 * 24 * 3600_000),
    },
  });
  return async () => {
    await prisma.subscription.deleteMany({ where: { id: sub.id } });
    await prisma.plan.deleteMany({ where: { id: plan.id } });
  };
}
