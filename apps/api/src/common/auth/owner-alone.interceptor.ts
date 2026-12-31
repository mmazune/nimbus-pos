import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, from, mergeMap } from 'rxjs';
import { AuditService } from '../audit';
import { PERMISSIONS_KEY } from '../decorators';

/**
 * T19 0e (RS5, V3-100): the owner holds the books' writing keys again. What he writes there
 * while not holding the accountant's role is his alone: no second person saw it. Each such
 * write leaves one trail line `OWNER_ACTED_ALONE`, and the owner's list of lone acts
 * (GET /api/day/open-tonight, part 9) reads them back.
 */
/** The books' writing keys the owner holds again (T19 0e): a write under one is marked. */
export const OWNER_ALONE_KEYS = [
  'accounting:accounts:edit',
  'accounting:months:lock',
  'accounting:opening:write',
  'accounting:years:write',
  'pos:accounting:accounts:create',
  'pos:accounting:journals:create',
  'pos:accounting:journals:reverse',
];

@Injectable()
export class OwnerAloneInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const keys =
      this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
        ctx.getHandler(),
        ctx.getClass(),
      ]) ?? [];
    const what = keys.find((k) => OWNER_ALONE_KEYS.includes(k));
    if (!what) return next.handle();
    const req = ctx.switchToHttp().getRequest();
    const user = req.user as
      | { id?: string; jobRoles?: string[]; roles?: { jobRole: string | null }[] }
      | undefined;
    const roles = (user?.jobRoles ??
      (user?.roles ?? []).map((r) => r.jobRole).filter(Boolean)) as string[];
    const alone = roles.includes('OWNER') && !roles.includes('ACCOUNTANT');
    if (!alone || !user?.id) return next.handle();
    const place = req.branchContext as { organizationId?: string; branchId?: string } | undefined;
    return next.handle().pipe(
      mergeMap((body: any) =>
        from(
          this.audit
            .log({
              actorUserId: user.id,
              action: 'OWNER_ACTED_ALONE',
              entityType: 'books',
              entityId: (body && typeof body === 'object' && body.id) || req.params?.id || null,
              metadata: { what, route: `${req.method} ${req.route?.path ?? req.path}` },
              orgId: place?.organizationId ?? null,
              branchId: place?.branchId ?? null,
            })
            .then(() => {
              if (body && typeof body === 'object' && !Array.isArray(body))
                return { ...body, ownerActedAlone: true };
              return body;
            }),
        ),
      ),
    );
  }
}
