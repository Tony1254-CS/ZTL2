import { NextResponse } from 'next/server';
import { DomainActionError, signVendorDecision } from '@/lib/domain';
import { attachSessionCookie, commitWorkspaceMutation, resolveSessionContext } from '@/lib/db';
import { jsonError } from '@/lib/api-helpers';

export const preferredRegion = 'sin1';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const ctx = await resolveSessionContext(req, 'risk_analyst');
    const expectedVersion = typeof body.expectedVersion === 'number' ? body.expectedVersion : undefined;
    const idempotencyKey =
      typeof body.idempotencyKey === 'string'
        ? body.idempotencyKey
        : req.headers.get('x-idempotency-key') ?? undefined;

    let refusalError: DomainActionError | null = null;

    const committed = await commitWorkspaceMutation({
      ctx,
      expectedVersion,
      idempotencyKey,
      endpoint: `/api/vendors/${id}/decision`,
      mutate: (state, persona) => {
        try {
          return signVendorDecision(state, persona, {
            vendorId: id,
            action: body.action === 'reject' ? 'reject' : 'approve',
            reason: String(body.reason ?? ''),
          });
        } catch (err) {
          if (err instanceof DomainActionError) {
            refusalError = err;
            return { refused: true, code: err.code, message: err.message };
          }
          throw err;
        }
      },
    });

    if (refusalError) {
      const errObj = refusalError as DomainActionError;
      const res = NextResponse.json(
        {
          ok: false,
          error: errObj.message,
          code: errObj.code,
          workspaceId: committed.workspaceId,
          version: committed.version,
          state: committed.state,
          ...(committed.isNewWorkspace ? { sessionToken: committed.token } : {}),
        },
        { status: errObj.status }
      );
      if (committed.isNewWorkspace) attachSessionCookie(res, committed.token);
      return res;
    }

    const res = NextResponse.json({
      ok: true,
      workspaceId: committed.workspaceId,
      persona: ctx.persona,
      version: committed.version,
      idempotentHit: committed.idempotentHit,
      result: committed.result,
      state: committed.state,
      ...(committed.isNewWorkspace ? { sessionToken: committed.token } : {}),
    });
    if (committed.isNewWorkspace) attachSessionCookie(res, committed.token);
    return res;
  } catch (err) {
    return jsonError(err);
  }
}
