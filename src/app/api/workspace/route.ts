import { NextResponse } from 'next/server';
import { getPersistenceInfo, loadWorkspaceState, resolveSessionContext } from '@/lib/db';
import { jsonError } from '@/lib/api-helpers';
import { Persona, PERSONA_META } from '@/lib/seed-data';

export const preferredRegion = 'sin1';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const requestedPersona = url.searchParams.get('persona') as Persona | null;
    const fallback: Persona =
      requestedPersona && requestedPersona in PERSONA_META ? requestedPersona : 'risk_analyst';

    const ctx = await resolveSessionContext(req, fallback);
    const state = await loadWorkspaceState(ctx.workspaceId);

    return NextResponse.json({
      ok: true,
      workspaceId: ctx.workspaceId,
      persona: ctx.persona,
      isSeedReadOnly: ctx.isSeedReadOnly,
      persistence: getPersistenceInfo(),
      state,
    });
  } catch (err) {
    return jsonError(err);
  }
}
