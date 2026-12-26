import type { Metadata } from 'next';
import { SiteNav } from '@/components/SiteNav';

export const metadata: Metadata = {
  title: 'Architecture — Countersign',
};

export default function ArchitecturePage() {
  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <SiteNav />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h1 className="text-2xl font-bold text-slate-900">System Architecture &amp; Failure Modes</h1>
          <p className="mt-1 text-sm text-slate-600">
            Four strict layers: UI, one Next.js server API, pure domain services (<code className="text-xs">engine.ts</code> + orchestrator), and RLS-protected Postgres in Singapore.
          </p>
        </div>

        {/* Diagram 1: Layered Architecture */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">1. Layered System Diagram</h2>
          <div className="mt-3 overflow-x-auto rounded border border-slate-200 bg-slate-50 p-4">
            <svg viewBox="0 0 820 210" className="h-auto min-w-[600px] w-full" role="img" aria-label="Countersign four-layer architecture">
              <rect x="20" y="20" width="170" height="160" rx="6" fill="#fff" stroke="#0f766e" strokeWidth="2" />
              <text x="105" y="48" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0f172a">UI Layer (Next.js)</text>
              <text x="105" y="75" textAnchor="middle" fontSize="10" fill="#475569">Workbench, Admin Lab</text>
              <text x="105" y="95" textAnchor="middle" fontSize="10" fill="#475569">Audit, Judge, Decks</text>
              <text x="105" y="115" textAnchor="middle" fontSize="10" fill="#475569">360px Responsive</text>
              <text x="105" y="150" textAnchor="middle" fontSize="10" fontWeight="600" fill="#0f766e">No direct DB access</text>

              <line x1="190" y1="100" x2="230" y2="100" stroke="#475569" strokeWidth="2" />
              <rect x="230" y="20" width="170" height="160" rx="6" fill="#fff" stroke="#334155" strokeWidth="2" />
              <text x="315" y="48" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0f172a">Server API (sin1)</text>
              <text x="315" y="75" textAnchor="middle" fontSize="10" fill="#475569">256-bit Token Hash</text>
              <text x="315" y="95" textAnchor="middle" fontSize="10" fill="#475569">RBAC &amp; Separation</text>
              <text x="315" y="115" textAnchor="middle" fontSize="10" fill="#475569">Idempotency &amp; 409</text>
              <text x="315" y="150" textAnchor="middle" fontSize="10" fontWeight="600" fill="#0f766e">AI Kill Switch Gate</text>

              <line x1="400" y1="100" x2="440" y2="100" stroke="#475569" strokeWidth="2" />
              <rect x="440" y="20" width="170" height="160" rx="6" fill="#f0fdfa" stroke="#0f766e" strokeWidth="2" />
              <text x="525" y="48" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0f172a">Domain &amp; engine.ts</text>
              <text x="525" y="75" textAnchor="middle" fontSize="10" fill="#475569">Pure I, E, R, Gates</text>
              <text x="525" y="95" textAnchor="middle" fontSize="10" fill="#475569">7-Agent State Machine</text>
              <text x="525" y="115" textAnchor="middle" fontSize="10" fill="#475569">Quote Verification</text>
              <text x="525" y="150" textAnchor="middle" fontSize="10" fontWeight="600" fill="#0f766e">Rules Mode Fallback</text>

              <line x1="610" y1="100" x2="650" y2="100" stroke="#475569" strokeWidth="2" />
              <rect x="650" y="20" width="150" height="160" rx="6" fill="#fff" stroke="#334155" strokeWidth="2" />
              <text x="725" y="48" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0f172a">Postgres (SG)</text>
              <text x="725" y="75" textAnchor="middle" fontSize="10" fill="#475569">25 Tables + RLS</text>
              <text x="725" y="95" textAnchor="middle" fontSize="10" fill="#475569">FOR UPDATE Locks</text>
              <text x="725" y="115" textAnchor="middle" fontSize="10" fill="#475569">GIN FTS Chunks</text>
              <text x="725" y="150" textAnchor="middle" fontSize="10" fontWeight="600" fill="#0f766e">SHA-256 Audit Chain</text>
            </svg>
          </div>
        </section>

        {/* Diagram 2: 7-Agent Orchestrator */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">2. Seven-Agent Orchestrator &amp; Data Flow</h2>
          <div className="mt-3 overflow-x-auto rounded border border-slate-200 bg-slate-50 p-4">
            <svg viewBox="0 0 820 170" className="h-auto min-w-[600px] w-full" role="img" aria-label="7-Agent orchestrator pipeline">
              {[
                { x: 15, t: 'Intake', s: 'Triage ratings' },
                { x: 130, t: 'Evidence', s: 'Quotes & dates' },
                { x: 245, t: 'Contract', s: 'C1-C10 redlines' },
                { x: 360, t: 'Crosscheck', s: 'Contradictions' },
                { x: 475, t: 'Challenger', s: 'Counter-case' },
                { x: 590, t: 'Negotiator', s: 'Ranked asks' },
                { x: 705, t: 'Sentinel', s: 'Clock & expiry' },
              ].map((b, i) => (
                <g key={b.t}>
                  <rect x={b.x} y="40" width="100" height="80" rx="6" fill="#fff" stroke="#0f766e" strokeWidth="1.5" />
                  <text x={b.x + 50} y="72" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f172a">{b.t}</text>
                  <text x={b.x + 50} y="94" textAnchor="middle" fontSize="10" fill="#475569">{b.s}</text>
                  {i < 6 && <line x1={b.x + 100} y1="80" x2={b.x + 115} y2="80" stroke="#475569" strokeWidth="1.5" />}
                </g>
              ))}
            </svg>
          </div>
        </section>

        {/* Failure Modes */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">3. Failure Modes &amp; Deterministic Fallbacks</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded border border-slate-200 p-3">
              <div className="font-bold text-slate-900">Gateway 402 / 403 / 429 or Kill Switch</div>
              <p className="mt-1 text-slate-600">Automatically logs egress status and falls back to Rules mode without blocking onboarding, scoring, or decisions.</p>
            </div>
            <div className="rounded border border-slate-200 p-3">
              <div className="font-bold text-slate-900">Unsupported AI Quote</div>
              <p className="mt-1 text-slate-600">Any model statement not matching an exact whitespace-normalized substring of the source document is dropped and counted.</p>
            </div>
            <div className="rounded border border-slate-200 p-3">
              <div className="font-bold text-slate-900">Concurrent Stale Write</div>
              <p className="mt-1 text-slate-600">Postgres row lock (<code className="text-[11px]">FOR UPDATE</code>) rejects stale <code className="text-[11px]">expectedVersion</code> with HTTP 409 Conflict; idempotency keys deduplicate double clicks.</p>
            </div>
            <div className="rounded border border-slate-200 p-3">
              <div className="font-bold text-slate-900">Prompt Injection in Vendor Text</div>
              <p className="mt-1 text-slate-600">Instruction passages are quarantined before extraction, logged in audit events, and produce identical risk scores with or without the attack text.</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
