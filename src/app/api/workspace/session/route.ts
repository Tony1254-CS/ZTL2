import { NextResponse } from 'next/server';
import {
  attachSessionCookie,
  clearSessionCookie,
  cloneSeedWorkspace,
  deletePrivateWorkspace,
  loadWorkspaceState,
  resolveSessionContext,
  setSessionPersona,
} from '@/lib/db';
import { jsonError } from '@/lib/api-helpers';
import { PERSONA_META, Persona } from '@/lib/seed-data';

export const preferredRegion = 'sin1';

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      action?: 'switch_persona' | 'reset' | 'erase' | 'init';
      persona?: Persona;
    };

    const action = body.action ?? 'switch_persona';
    const ctx = await resolveSessionContext(req, 'risk_analyst');

    if (action === 'erase') {
      if (!ctx.isSeedReadOnly) {
        await deletePrivateWorkspace(ctx.workspaceId);
      }
      const res = NextResponse.json({ ok: true, erased: true });
      clearSessionCookie(res);
      return res;
    }

    if (action === 'reset') {
      if (!ctx.isSeedReadOnly) {
        await deletePrivateWorkspace(ctx.workspaceId);
      }
      const nextPersona: Persona =
        body.persona && body.persona in PERSONA_META ? body.persona : ctx.persona;
      const cloned = await cloneSeedWorkspace(nextPersona);
      const res = NextResponse.json({
        ok: true,
        workspaceId: cloned.workspaceId,
        persona: cloned.persona,
        isSeedReadOnly: false,
        sessionToken: cloned.token,
        state: cloned.state,
      });
      attachSessionCookie(res, cloned.token);
      return res;
    }

    const targetPersona: Persona =
      body.persona && body.persona in PERSONA_META ? body.persona : ctx.persona;

    if (ctx.isSeedReadOnly || !ctx.token) {
      const cloned = await cloneSeedWorkspace(targetPersona);
      const res = NextResponse.json({
        ok: true,
        workspaceId: cloned.workspaceId,
        persona: cloned.persona,
        isSeedReadOnly: false,
        sessionToken: cloned.token,
        state: cloned.state,
      });
      attachSessionCookie(res, cloned.token);
      return res;
    }

    await setSessionPersona(ctx.token, targetPersona);
    const state = await loadWorkspaceState(ctx.workspaceId);
    return NextResponse.json({
      ok: true,
      workspaceId: ctx.workspaceId,
      persona: targetPersona,
      isSeedReadOnly: false,
      state,
    });
  } catch (err) {
    return jsonError(err);
  }
}
