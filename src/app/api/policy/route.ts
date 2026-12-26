import { NextResponse } from 'next/server';
import { calculateRiskAssessment } from '@/lib/engine';
import { getActivePolicy, getLatestAssessment, getVendorGrades, publishPolicyVersion } from '@/lib/domain';
import { loadWorkspaceState, resolveSessionContext } from '@/lib/db';
import { jsonError, runMutationRoute } from '@/lib/api-helpers';

export const preferredRegion = 'sin1';

export async function POST(req: Request) {
  const cloned = req.clone();
  const bodyPeek = (await cloned.json().catch(() => ({}))) as { action?: string; controlCap?: number };

  if (bodyPeek.action === 'preview') {
    try {
      const ctx = await resolveSessionContext(req, 'admin');
      const state = await loadWorkspaceState(ctx.workspaceId);
      const current = getActivePolicy(state);
      const cap = typeof bodyPeek.controlCap === 'number' ? bodyPeek.controlCap : current.controlCap;
      const previewPolicy = { ...current, controlCap: cap };

      const rows = state.vendors.map((v) => {
        const grades = getVendorGrades(state, v.id);
        const before = getLatestAssessment(state, v.id)!;
        const after = calculateRiskAssessment(v.ratings, grades, v.annualSpendUsd, previewPolicy);
        return {
          vendorId: v.id,
          vendorName: v.name,
          beforeResidual: before.residual,
          afterResidual: after.residual,
          beforeTier: before.tier,
          afterTier: after.tier,
          beforeRecommendation: before.recommendation,
          afterRecommendation: after.recommendation,
          tierChanged: before.tier !== after.tier,
          recommendationChanged: before.recommendation !== after.recommendation,
        };
      });

      return NextResponse.json({
        ok: true,
        preview: {
          currentCap: current.controlCap,
          previewCap: cap,
          tierChanges: rows.filter((r) => r.tierChanged),
          recommendationChanges: rows.filter((r) => r.recommendationChanged),
          rows,
        },
      });
    } catch (err) {
      return jsonError(err);
    }
  }

  return runMutationRoute(req, '/api/policy', (body, state, persona) => {
    return publishPolicyVersion(state, persona, {
      controlCap: Number(body.controlCap ?? 0.7),
      reason: String(body.reason ?? ''),
      name: typeof body.name === 'string' ? body.name : undefined,
    });
  });
}
