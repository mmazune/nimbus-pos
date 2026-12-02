import type { Request } from 'express';
import type { Bg3ReliabilityService } from '../../modules/bg3-reliability/bg3-reliability.service';

/**
 * T13 (phases 1 and 3): a write that accepts an `Idempotency-Key` header. Sent again with the
 * same key (a double tap, or a resend after a dropped connection), it answers as it did the first
 * time and does nothing twice; sent at the same instant, the second waits for the first. A
 * different body with the same key is refused (409 IDEMPOTENCY_KEY_PAYLOAD_MISMATCH); a write
 * that failed runs again. Without the header the write runs as before.
 */
export function keyed<T>(
  bg3: Bg3ReliabilityService,
  req: Request,
  scope: string,
  fingerprintSource: unknown,
  handler: () => Promise<T>,
): Promise<T> {
  const ctx = (req as any).branchContext as
    | { organizationId?: string; branchId?: string }
    | undefined;
  const user = (req as any).user as { id?: string } | undefined;
  return bg3.guard<T>(
    {
      req,
      scope,
      routeMethod: (req.method?.toUpperCase() as 'POST' | 'PATCH' | 'PUT' | 'DELETE') ?? 'POST',
      routePath: (req.originalUrl ?? req.url ?? '').split('?')[0],
      category: null,
      idempotencyMode: 'optional',
      // The branch is part of what a key promises: the same key and body in another branch is a
      // different request (409), never the first branch's answer.
      fingerprintSource: { branchId: ctx?.branchId ?? null, body: fingerprintSource },
      actorUserId: user?.id ?? null,
      orgId: ctx?.organizationId ?? null,
      branchId: ctx?.branchId ?? null,
    },
    handler,
  );
}
