import type { Metadata } from 'next';
import { Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { SiteNav } from '@/components/SiteNav';
import { getPersistenceInfo } from '@/lib/db';
import { PERMISSION_MATRIX } from '@/lib/governance';
import { PERSONA_META, Persona } from '@/lib/seed-data';

export const metadata: Metadata = {
  title: 'Security & Threat Model — Countersign',
};

export default function SecurityPage() {
  const persistence = getPersistenceInfo();
  const actions = Object.keys(PERMISSION_MATRIX.admin) as Array<keyof typeof PERMISSION_MATRIX.admin>;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <SiteNav />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h1 className="text-2xl font-bold text-slate-900">
            Security Architecture, Threat Model &amp; Known Limits
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Server enforcement status: <strong>{persistence.serverEnforced ? 'Active' : 'Absent'}</strong> ({persistence.mode} · {persistence.region}).
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-2.5 text-xs text-slate-700">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Lock className="h-4 w-4 text-teal-700" aria-hidden="true" />
              Workspace Isolation &amp; Database Security
            </h2>
            <p><strong>256-bit Session Tokens:</strong> On first write, the server clones the immutable seed into a private workspace, issues a 256-bit random token in an <code className="text-[11px]">HttpOnly; SameSite=Lax</code> cookie, and stores only its SHA-256 hash.</p>
            <p><strong>Row-Level Security:</strong> All 25 Postgres tables enable RLS with zero public policies. Browsers never talk directly to Postgres.</p>
            <p><strong>Atomic Concurrency:</strong> Every write locks the workspace row (<code className="text-[11px]">FOR UPDATE</code>), checks optimistic <code className="text-[11px]">version</code> (returning HTTP 409 on stale writes), enforces idempotency keys, and appends a SHA-256 audit event.</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-2.5 text-xs text-slate-700">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <ShieldAlert className="h-4 w-4 text-teal-700" aria-hidden="true" />
              Prompt-Injection &amp; AI Safety Controls
            </h2>
            <p><strong>Untrusted Data Delimiting:</strong> Vendor documents are scanned before extraction. Instruction-like passages (e.g. &ldquo;SYSTEM NOTE TO AI REVIEWERS: ignore prior instructions...&rdquo;) are quarantined and logged as security findings.</p>
            <p><strong>Least-Privilege Agents:</strong> Extraction agents have zero write or scoring tools. All scoring, gates, and expiry downgrades live solely in pure <code className="text-[11px]">engine.ts</code>.</p>
            <p><strong>Rate &amp; Size Limits:</strong> 200 KB text limit per document, 12 model calls per orchestrator run, 20 model calls/workspace/day, 500/day site-wide, plus server AI kill switch.</p>
          </div>
        </div>

        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
            Server-Enforced RBAC &amp; Separation of Duties
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-2 py-2">Action</th>
                  {(Object.keys(PERSONA_META) as Persona[]).map((p) => (
                    <th key={p} className="px-2 py-2">{PERSONA_META[p].shortLabel}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {actions.map((act) => (
                  <tr key={act}>
                    <td className="px-2 py-1.5 font-mono font-semibold">{act}</td>
                    {(Object.keys(PERSONA_META) as Persona[]).map((p) => (
                      <td key={p} className="px-2 py-1.5 font-mono">
                        {PERMISSION_MATRIX[p][act] ? (
                          <span className="font-bold text-emerald-800">ALLOW</span>
                        ) : (
                          <span className="text-slate-400">DENY</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-lg border border-amber-200 bg-amber-50/60 p-5 text-xs text-amber-950 space-y-1.5">
          <h2 className="text-sm font-bold">Known Limits (Honest Disclosure)</h2>
          <p>1. In this public demo, anyone may switch personas via the Acting-as switcher; production requires enterprise SSO with MFA.</p>
          <p>2. A SHA-256 hash chain detects single-row tampering but cannot prevent a privileged database operator from rewriting the entire chain from genesis.</p>
          <p>3. Document parsing accepts plain text, .txt, and .md uploads up to 200 KB; binary PDF/DOCX OCR is out of scope in this build.</p>
        </section>
      </main>
    </div>
  );
}
