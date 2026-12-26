import type { Metadata } from 'next';
import { SiteNav } from '@/components/SiteNav';
import { REGULATORY_PACK } from '@/lib/seed-data';

export const metadata: Metadata = {
  title: 'Documentation & Decisions — Countersign',
};

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <SiteNav />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h1 className="text-2xl font-bold text-slate-900">
            Countersign Documentation, API, Agent Contracts &amp; Decisions
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Complete reference for Meridian Delta Bank&apos;s fictional third-party &amp; AI vendor governance platform.
          </p>
        </div>

        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-2 text-xs text-slate-700">
          <h2 className="text-base font-bold text-slate-900">User &amp; Admin Guides</h2>
          <p><strong>Requesters (/demo-user):</strong> Submit plain-language requests to generate preliminary inherent ratings and questionnaires. Requesters cannot accept findings or approve vendors.</p>
          <p><strong>Risk Analysts:</strong> Upload evidence (.txt, .md, paste), inspect Rules/AI proposed grades and exact quotes, accept/override grades, review Crosscheck contradictions, and advance the demo clock.</p>
          <p><strong>Risk &amp; Procurement Approvers:</strong> Review Challenger counter-cases on the Decision Brief, record a written reason, and countersign. Both signatures are required when Inherent &ge; 60 or annual spend &ge; $250k.</p>
          <p><strong>Admins (/admin):</strong> Preview and publish policy versions, manage the AI kill switch, toggle automation rules, and approve analyst correction memory rules.</p>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">Server API Reference</h2>
          <ul className="mt-2 space-y-1.5 font-mono text-xs text-slate-700">
            <li>GET /api/workspace — Resolve session &amp; load workspace snapshot</li>
            <li>POST /api/workspace/session — Switch persona, reset, or erase private workspace</li>
            <li>POST /api/requests — Create vendor onboarding request &amp; intake triage</li>
            <li>POST /api/vendors/:id/questionnaire — Save Q1–Q12 responses</li>
            <li>POST /api/vendors/:id/documents — Ingest evidence or load V01 D5</li>
            <li>POST /api/vendors/:id/findings — Accept or override findings &amp; recompute assessment</li>
            <li>POST /api/vendors/:id/decision — Dual-signature approve/reject with RBAC &amp; gate checks</li>
            <li>POST /api/vendors/:id/agents — Run persisted 7-agent orchestrator</li>
            <li>POST /api/clock — Advance workspace as_of (+7/+30/+90d) &amp; run Sentinel</li>
            <li>POST /api/policy — Preview or publish policy version</li>
            <li>POST /api/admin — AI kill switch, automation rules, memory CRUD &amp; approvals</li>
            <li>POST /api/copilot — Postgres FTS search &amp; cited answers</li>
            <li>GET /api/audit/export · GET /api/renewals/:vendorId/ics · POST /api/judge/run</li>
          </ul>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">Regulatory Pack (Engineering Mapping, Not Legal Advice)</h2>
          <div className="mt-3 space-y-2.5 text-xs">
            {REGULATORY_PACK.map((r) => (
              <div key={r.id} className="rounded border border-slate-200 bg-slate-50 p-3">
                <div className="font-bold text-slate-900">{r.framework}</div>
                <div className="mt-0.5 text-slate-700">{r.scope}</div>
                <div className="mt-1 font-medium text-teal-900">{r.status}</div>
                <div className="mt-0.5 text-[11px] text-slate-500">Checked: {r.dateChecked} · Source: {r.source}</div>
              </div>
            ))}
          </div>
        </section>

        <section id="decisions" className="rounded-lg border border-slate-200 bg-white p-5 space-y-2 text-xs text-slate-700">
          <h2 className="text-base font-bold text-slate-900">Architecture &amp; Scope Decisions (#decisions)</h2>
          <p><strong>D-01 Stack &amp; Residency:</strong> Next.js 16 App Router (TypeScript strict) deployed on Vercel Singapore (<code className="text-[11px]">sin1</code>) backed by Supabase Postgres 17 in Singapore (<code className="text-[11px]">ap-southeast-1</code>), matching Meridian Delta Bank&apos;s BD/SG residency constraint.</p>
          <p><strong>D-02 RLS + Server-Verified RPCs:</strong> All 25 tables enforce Row-Level Security with zero public policies. Server API routes authenticate via a 256-bit secret hash checked inside <code className="text-[11px]">SECURITY DEFINER</code> Postgres RPCs using <code className="text-[11px]">FOR UPDATE</code> row locking.</p>
          <p><strong>D-03 AI Gateway &amp; Rules Fallback:</strong> Uses Vercel AI Gateway (<code className="text-[11px]">google/gemini-2.5-flash</code> and <code className="text-[11px]">anthropic/claude-opus-4.5</code>) when enabled and funded; automatically falls back to deterministic Rules mode on kill switch, Restricted classification, or gateway 402/403/429.</p>
          <p><strong>D-04 Pure Calculation Engine:</strong> All risk, gate, renewal, analytics, blast-radius, and sourcing calculations live exclusively in <code className="text-[11px]">src/lib/engine.ts</code>, shared by server routes, UI previews, and Vitest golden tests.</p>
        </section>
      </main>
    </div>
  );
}
