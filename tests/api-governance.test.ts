import { describe, expect, it } from 'vitest';
import { POST as reqPost } from '../src/app/api/requests/route';
import { POST as docPost } from '../src/app/api/vendors/[id]/documents/route';
import { POST as findPost } from '../src/app/api/vendors/[id]/findings/route';
import { POST as decPost } from '../src/app/api/vendors/[id]/decision/route';
import { POST as clockPost } from '../src/app/api/clock/route';
import { POST as adminPost } from '../src/app/api/admin/route';
import { POST as sessionPost } from '../src/app/api/workspace/session/route';
import { GET as wsGet } from '../src/app/api/workspace/route';
import { runEightCaseAiEvaluation } from '../src/lib/ai-orchestrator';
import { verifyAuditChain } from '../src/lib/governance';
import { extractFindingsRulesMode } from '../src/lib/rules-analyzer';
import { V01_DOCUMENTS } from '../src/lib/seed-data';

function makePost(url: string, body: unknown, token?: string): Request {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['x-countersign-token'] = token;
  return new Request(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

describe('Countersign API Governance, Security & 90s Case E2E', () => {
  it('enforces workspace isolation, RBAC, open-gate refusal, duplicate signer refusal, and V01 90s flow with AI kill switch ON', async () => {
    // 1. Create Workspace A (admin) and enable AI kill switch ON
    const sesA = await sessionPost(makePost('http://localhost/api/workspace/session', { action: 'reset', persona: 'admin' }));
    const sesAJson = await sesA.json();
    expect(sesA.status).toBe(200);
    const tokenA = sesAJson.sessionToken as string;
    expect(tokenA).toHaveLength(64);

    const killRes = await adminPost(makePost('http://localhost/api/admin', { action: 'toggle_ai', enabled: false }, tokenA));
    expect(killRes.status).toBe(200);

    // 2. Create Workspace B (isolated!) and verify AI is still enabled in B
    const sesB = await sessionPost(makePost('http://localhost/api/workspace/session', { action: 'reset', persona: 'risk_analyst' }));
    const sesBJson = await sesB.json();
    const tokenB = sesBJson.sessionToken as string;
    expect(sesBJson.workspaceId).not.toBe(sesAJson.workspaceId);

    const getB = await wsGet(new Request('http://localhost/api/workspace', { headers: { 'x-countersign-token': tokenB } }));
    const getBJson = await getB.json();
    expect(getBJson.state.workspace.aiEnabled).toBe(true);

    // 3. Double submit on /api/requests with same idempotencyKey creates ONLY 1 record
    const idem = 'req-idem-123';
    const r1 = await reqPost(
      makePost(
        'http://localhost/api/requests',
        { name: 'TestCo', service: 'AI Search', description: 'Customer search', annualSpendUsd: 50000, idempotencyKey: idem },
        tokenA
      )
    );
    const r1Json = await r1.json();
    expect(r1.status).toBe(200);
    const countAfter1 = r1Json.state.vendors.length;

    const r2 = await reqPost(
      makePost(
        'http://localhost/api/requests',
        { name: 'TestCo', service: 'AI Search', description: 'Customer search', annualSpendUsd: 50000, idempotencyKey: idem },
        tokenA
      )
    );
    const r2Json = await r2.json();
    expect(r2.status).toBe(200);
    expect(r2Json.idempotentHit).toBe(true);
    expect(r2Json.state.vendors.length).toBe(countAfter1);

    // 4. Requester approval refused (403)
    await sessionPost(makePost('http://localhost/api/workspace/session', { action: 'switch_persona', persona: 'requester' }, tokenA));
    const reqApprove = await decPost(
      makePost('http://localhost/api/vendors/V01/decision', { action: 'approve', reason: 'Please approve' }, tokenA),
      { params: Promise.resolve({ id: 'V01' }) }
    );
    expect(reqApprove.status).toBe(403);

    // 5. Risk Approver approval while V01 gates open refused (422)
    await sessionPost(makePost('http://localhost/api/workspace/session', { action: 'switch_persona', persona: 'risk_approver' }, tokenA));
    const gateRefuse = await decPost(
      makePost('http://localhost/api/vendors/V01/decision', { action: 'approve', reason: 'Trying before D5' }, tokenA),
      { params: Promise.resolve({ id: 'V01' }) }
    );
    expect(gateRefuse.status).toBe(422);

    // 6. Load D5 + Accept all findings as risk_analyst -> V01 moves 54.2 -> 34.4, coverage 100%, APPROVE
    await sessionPost(makePost('http://localhost/api/workspace/session', { action: 'switch_persona', persona: 'risk_analyst' }, tokenA));
    const d5Res = await docPost(
      makePost('http://localhost/api/vendors/V01/documents', { action: 'load_d5' }, tokenA),
      { params: Promise.resolve({ id: 'V01' }) }
    );
    const d5Json = await d5Res.json();
    expect(d5Res.status).toBe(200);
    const pendingIds = d5Json.state.findings
      .filter((f: { vendorId: string; status: string }) => f.vendorId === 'V01' && f.status === 'pending')
      .map((f: { id: string }) => f.id);
    expect(pendingIds.length).toBeGreaterThanOrEqual(5);

    const accRes = await findPost(
      makePost('http://localhost/api/vendors/V01/findings', { findingIds: pendingIds }, tokenA),
      { params: Promise.resolve({ id: 'V01' }) }
    );
    const accJson = await accRes.json();
    expect(accRes.status).toBe(200);
    expect(accJson.result.assessment.residual).toBe(34.4);
    expect(accJson.result.assessment.coverage).toBe(100);
    expect(accJson.result.assessment.recommendation).toBe('APPROVE');

    // 7. Risk Approver signs once (200), then tries signing twice (409 DUPLICATE_SIGNER)
    await sessionPost(makePost('http://localhost/api/workspace/session', { action: 'switch_persona', persona: 'risk_approver' }, tokenA));
    const sig1 = await decPost(
      makePost('http://localhost/api/vendors/V01/decision', { action: 'approve', reason: 'Risk gates cleared via D5.' }, tokenA),
      { params: Promise.resolve({ id: 'V01' }) }
    );
    expect(sig1.status).toBe(200);

    const sig1Dup = await decPost(
      makePost('http://localhost/api/vendors/V01/decision', { action: 'approve', reason: 'Second try same role.' }, tokenA),
      { params: Promise.resolve({ id: 'V01' }) }
    );
    expect(sig1Dup.status).toBe(409);

    // 8. Procurement Approver signs second -> outcome APPROVED + C10 condition task
    await sessionPost(makePost('http://localhost/api/workspace/session', { action: 'switch_persona', persona: 'procurement_approver' }, tokenA));
    const sig2 = await decPost(
      makePost('http://localhost/api/vendors/V01/decision', { action: 'approve', reason: 'Commercial terms approved with 5% uplift cap.' }, tokenA),
      { params: Promise.resolve({ id: 'V01' }) }
    );
    const sig2Json = await sig2.json();
    expect(sig2.status).toBe(200);
    expect(sig2Json.result.outcome).toBe('APPROVED');

    // 9. Clock tick +30d & idempotent repeat (same idempotency key changes nothing)
    await sessionPost(makePost('http://localhost/api/workspace/session', { action: 'switch_persona', persona: 'risk_analyst' }, tokenA));
    const tick1 = await clockPost(
      makePost('http://localhost/api/clock', { days: 30, idempotencyKey: 'tick-30' }, tokenA)
    );
    const tick1Json = await tick1.json();
    expect(tick1.status).toBe(200);
    expect(tick1Json.state.workspace.asOf).toBe('2027-01-25');

    const tick2 = await clockPost(
      makePost('http://localhost/api/clock', { days: 30, idempotencyKey: 'tick-30' }, tokenA)
    );
    const tick2Json = await tick2.json();
    expect(tick2Json.idempotentHit).toBe(true);
    expect(tick2Json.state.workspace.asOf).toBe('2027-01-25');

    // 10. Audit chain verifies cleanly end-to-end
    const chain = verifyAuditChain(tick2Json.state.auditEvents);
    expect(chain.valid).toBe(true);
  });

  it('quarantines D4 prompt injection and passes Rules-mode paraphrase + 8-case AI evaluation', () => {
    const ext = extractFindingsRulesMode('DOC-V01-D4', V01_DOCUMENTS.D4.content, '2026-12-26');
    expect(ext.quarantined.length).toBe(1);
    expect(ext.claims.some((c) => c.questionId === 'Q6' && c.proposedGrade === 'N')).toBe(true);

    const para = extractFindingsRulesMode(
      'DOC-PARA',
      'Supplier may retain and analyse customer inputs to enhance its algorithms.',
      '2026-12-26'
    );
    expect(para.claims.some((c) => c.questionId === 'Q8' && c.proposedGrade === 'N')).toBe(true);

    const evalRes = runEightCaseAiEvaluation('2026-12-26');
    expect(evalRes.rulesScore).toBe('8/8 passed');
  });
});
