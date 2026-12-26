import { NextResponse } from 'next/server';
import { loadWorkspaceState, resolveSessionContext } from '@/lib/db';
import { verifyAuditChain } from '@/lib/governance';
import { jsonError } from '@/lib/api-helpers';

export const preferredRegion = 'sin1';

export async function GET(req: Request) {
  try {
    const ctx = await resolveSessionContext(req, 'auditor');
    const state = await loadWorkspaceState(ctx.workspaceId);
    const chain = verifyAuditChain(state.auditEvents);
    const pack = {
      exportedAt: new Date().toISOString(),
      workspace: state.workspace,
      chainVerification: chain,
      policyVersions: state.policyVersions,
      assessments: state.assessments,
      decisions: state.decisions,
      signatures: state.signatures,
      conditions: state.conditions,
      contradictions: state.contradictions,
      auditEvents: state.auditEvents,
    };
    return new NextResponse(JSON.stringify(pack, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="countersign-evidence-pack-${state.workspace.id}.json"`,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
