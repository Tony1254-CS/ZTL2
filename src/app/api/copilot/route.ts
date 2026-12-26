import { NextResponse } from 'next/server';
import { answerCopilotQuery } from '@/lib/ai-orchestrator';
import { loadWorkspaceState, resolveSessionContext, searchChunksFts } from '@/lib/db';
import { jsonError } from '@/lib/api-helpers';

export const preferredRegion = 'sin1';

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { query?: string; vendorId?: string };
    const query = String(body.query ?? '').trim();
    if (!query) {
      return NextResponse.json({ ok: false, error: 'Query is required.' }, { status: 400 });
    }
    const ctx = await resolveSessionContext(req, 'risk_analyst');
    const state = await loadWorkspaceState(ctx.workspaceId);
    const hits = await searchChunksFts(ctx.workspaceId, query, state.workspace.asOf, body.vendorId);
    const response = answerCopilotQuery(state, query, hits);
    return NextResponse.json({ ok: true, workspaceId: ctx.workspaceId, response });
  } catch (err) {
    return jsonError(err);
  }
}
