'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { calculateRiskAssessment, DEFAULT_POLICY } from '@/lib/engine';
import { ChainVerificationResult, verifyAuditChain } from '@/lib/governance';
import { WorkspaceState } from '@/lib/workspace-types';
import { SiteNav } from './SiteNav';

export function AuditClient({ initialState }: { initialState: WorkspaceState }) {
  const [state] = useState<WorkspaceState>(initialState);
  const [search, setSearch] = useState('');
  const [chainResult, setChainResult] = useState<ChainVerificationResult>(() =>
    verifyAuditChain(initialState.auditEvents)
  );
  const [tamperResult, setTamperResult] = useState<ChainVerificationResult | null>(null);
  const [replayResult, setReplayResult] = useState<
    Array<{ vendorId: string; assessmentId: string; storedR: number; replayedR: number; match: boolean }>
  >([]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...state.auditEvents]
      .sort((a, b) => b.seq - a.seq)
      .filter(
        (e) =>
          !q ||
          e.eventType.toLowerCase().includes(q) ||
          e.entityId.toLowerCase().includes(q) ||
          e.actorPersona.toLowerCase().includes(q) ||
          e.canonicalText.toLowerCase().includes(q)
      );
  }, [state.auditEvents, search]);

  const handleVerify = () => {
    setTamperResult(null);
    setChainResult(verifyAuditChain(state.auditEvents));
  };

  const handleTamperTest = () => {
    const copy = state.auditEvents.map((e) => ({ ...e }));
    const targetIdx = copy.length > 2 ? 2 : 0;
    if (copy[targetIdx]) {
      copy[targetIdx].canonicalText = copy[targetIdx].canonicalText + ' /* TAMPERED */';
    }
    setTamperResult(verifyAuditChain(copy));
  };

  const handleReplay = () => {
    const results = state.vendors.map((v) => {
      const asm = state.assessments
        .filter((a) => a.vendorId === v.id)
        .sort((a, b) => b.version - a.version)[0];
      const policy =
        state.policyVersions.find((p) => p.id === asm?.policyVersionId)?.config ?? DEFAULT_POLICY;
      const grades = Object.fromEntries(
        state.answers
          .filter((a) => a.vendorId === v.id)
          .map((a) => [a.questionId, a.grade])
      ) as Parameters<typeof calculateRiskAssessment>[1];
      const recomputed = calculateRiskAssessment(v.ratings, grades, v.annualSpendUsd, policy);
      return {
        vendorId: v.id,
        assessmentId: asm?.id ?? '—',
        storedR: asm?.residual ?? 0,
        replayedR: recomputed.residual,
        match: asm?.residual === recomputed.residual && asm?.recommendation === recomputed.recommendation,
      };
    });
    setReplayResult(results);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <SiteNav />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Tamper-Evident Audit Chain &amp; Decision Replay
              </h1>
              <p className="mt-1 text-xs text-slate-600">
                Every mutation computes <code className="text-[11px]">SHA-256(previous_hash + &quot;\n&quot; + canonical_text)</code> inside the Postgres transaction.
              </p>
              <p className="mt-1 text-xs font-medium text-amber-900">
                Honest limitation: a hash chain detects single-row or mid-chain tampering, but cannot stop a privileged database operator from rewriting the entire chain from genesis.
              </p>
            </div>
            <div className="no-print flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleVerify}
                className="inline-flex items-center gap-1.5 rounded bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Verify chain
              </button>
              <button
                type="button"
                onClick={handleReplay}
                className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Replay decision
              </button>
              <button
                type="button"
                onClick={handleTamperTest}
                className="inline-flex items-center gap-1.5 rounded border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-900 hover:bg-red-100"
              >
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                Tamper test
              </button>
              <a
                href="/api/audit/export"
                className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export JSON
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Print receipt
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div
              className={`rounded border p-3 text-xs ${
                chainResult.valid
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                  : 'border-red-300 bg-red-50 text-red-950'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Live Chain Verification ({chainResult.checkedCount} events):{' '}
                {chainResult.valid ? 'VALID' : 'BROKEN'}
              </div>
              {chainResult.reason && <p className="mt-1">{chainResult.reason}</p>}
            </div>

            {tamperResult && (
              <div className="rounded border border-red-300 bg-red-50 p-3 text-xs text-red-950">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  In-Memory Tamper Simulation: BROKEN AT #{tamperResult.firstBrokenSeq} (
                  {tamperResult.firstBrokenId})
                </div>
                <p className="mt-1">{tamperResult.reason}</p>
              </div>
            )}
          </div>
        </div>

        {replayResult.length > 0 && (
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold text-slate-900">
              Deterministic Decision Replay ({replayResult.filter((r) => r.match).length}/{replayResult.length} exact matches)
            </h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-3 text-xs">
              {replayResult.map((r) => (
                <div key={r.vendorId} className="flex items-center justify-between rounded border border-slate-200 p-2.5">
                  <span className="font-mono font-bold text-slate-900">
                    {r.vendorId} ({r.assessmentId})
                  </span>
                  <span className="font-mono tabular-nums text-emerald-800">
                    {r.storedR} == {r.replayedR} · {r.match ? 'MATCH' : 'MISMATCH'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <div className="no-print flex items-center gap-2">
            <Search className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search audit events by type, entity, persona, or payload..."
              className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
          <div className="space-y-2">
            {filtered.map((ev) => (
              <div key={ev.id} className="rounded border border-slate-200 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-teal-800">#{ev.seq}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-900">
                      {ev.eventType}
                    </span>
                    <span className="text-slate-600">
                      actor: <strong>{ev.actorPersona}</strong> · {ev.entityType}:{ev.entityId}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">{ev.createdAt}</span>
                </div>
                <div className="mt-1.5 font-mono text-[11px] text-slate-600 break-all">
                  prev: {ev.previousHash.slice(0, 16)}... → hash: {ev.eventHash.slice(0, 24)}...
                </div>
                <div className="mt-1 rounded bg-slate-50 p-2 font-mono text-[11px] text-slate-800 break-all">
                  {ev.canonicalText}
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
