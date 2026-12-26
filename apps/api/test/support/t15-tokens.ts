// T15 2b(c): no API answer carries an invitation or reset token any more. Tests that still drive
// the link path (a mailer's job, not built yet) plant a token they know in place of the stored
// hash [emulation: stands for the delivery a mailer would make]. The token is made at run time
// and never written down.
import * as crypto from 'crypto';
import type { PrismaClient } from '@prisma/client';

const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

/** The invitation's token, replaced by one this test knows. */
export async function plantInvitationToken(prisma: PrismaClient, invitationId: string) {
  const token = `inv_${crypto.randomBytes(16).toString('hex')}`;
  await prisma.invitation.update({
    where: { id: invitationId },
    data: { tokenHash: sha256(token) },
  });
  return token;
}

/** The person's newest live reset token of this purpose, replaced by one this test knows. */
export async function plantResetToken(
  prisma: PrismaClient,
  userId: string,
  purpose: 'FORGOT_PASSWORD' | 'INVITATION_FIRST_LOGIN' | 'FORCE_RESET_BY_ADMIN',
) {
  const live = await prisma.passwordResetToken.findFirst({
    where: { userId, purpose, consumedAt: null, invalidatedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  if (!live) throw new Error(`no live ${purpose} token for ${userId}`);
  const token = `prt_${crypto.randomBytes(24).toString('hex')}`;
  await prisma.passwordResetToken.update({
    where: { id: live.id },
    data: { tokenHash: sha256(token) },
  });
  return token;
}
