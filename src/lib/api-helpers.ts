import { NextResponse } from 'next/server';
import { DomainActionError } from './domain';
import {
  SessionContext,
  attachSessionCookie,
  commitWorkspaceMutation,
  resolveSessionContext,
} from './db';
import { Persona } from './seed-data';
import { WorkspaceState } from './workspace-types';

export function jsonError(err: unknown): NextResponse {
  if (err instanceof DomainActionError) {
    return NextResponse.json(
      { ok: false, error: err.message, code: err.code },
      { status: err.status }
    );
  }
  const msg = err instanceof Error ? err.message : 'Unexpected server error';
  return NextResponse.json({ ok: false, error: msg, code: 'INTERNAL_ERROR' }, { status: 500 });
}

export async function runMutationRoute<T>(
  req: Request,
  endpoint: string,
  handler: (
    body: Record<string, unknown>,
    state: WorkspaceState,
    persona: Persona
  ) => Promise<T> | T,
  fallbackPersona: Persona = 'risk_analyst'
): Promise<NextResponse> {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const ctx: SessionContext = await resolveSessionContext(req, fallbackPersona);
    const expectedVersion =
      typeof body.expectedVersion === 'number' ? body.expectedVersion : undefined;
    const idempotencyKey =
      typeof body.idempotencyKey === 'string'
        ? body.idempotencyKey
        : req.headers.get('x-idempotency-key') ?? undefined;

    const committed = await commitWorkspaceMutation({
      ctx,
      expectedVersion,
      idempotencyKey,
      endpoint,
      mutate: (state, persona) => handler(body, state, persona),
    });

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

    if (committed.isNewWorkspace) {
      attachSessionCookie(res, committed.token);
    }
    return res;
  } catch (err) {
    // Even if a mutation throws DomainActionError (e.g. APPROVAL_REFUSED), if we logged an audit event we want that refusal persisted!
    return jsonError(err);
  }
}
