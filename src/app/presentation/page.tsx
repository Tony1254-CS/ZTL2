'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SiteNav } from '@/components/SiteNav';

const SLIDES = [
  { title: '1. The Blind Spot', subtitle: 'Buyers approve vendors on the vendor’s own word.', body: 'Questionnaires promise “no training” and “Singapore only”. Draft contracts quietly allow model improvement on de-identified content and US overflow subprocessors. Nobody reads both side by side before signing.' },
  { title: '2. The Promise: AI Finds. Code Calculates. People Decide.', subtitle: 'Zero black-box risk scores.', body: 'AI and Rules mode extract verbatim quoted claims. Deterministic TypeScript (engine.ts) computes Inherent I, Effectiveness E, Residual R, and six hard gates. Accountable humans countersign.' },
  { title: '3. Flagship Proof: ScribeWell AI (V01)', subtitle: 'D1–D4 vs D5 Remediation.', body: 'Starts at I=81.3, R=54.2, Coverage 44%, BLOCKED G1 G2 G3 G5 (expired SOC 2, Cedar Speech in Virginia, §4.2 training clause, 10-day incident notice, plus quarantined prompt injection). After D5: R=34.4, Coverage 100%, APPROVE with 2 approvers.' },
  { title: '4. Six Hard Gates', subtitle: 'A good average never hides one fatal flaw.', body: 'G1 Assurance (I>=60 & Q1!=A), G2 Residency (Data>=3 & Q6 N/X), G3 Training Use (Q8 N/X), G4 Exit (Crit=4 & Q12 N/X), G5 Contradiction (any X), G6 AI Oversight (AI=4 & Q9 N/X).' },
  { title: '5. Seven Least-Privilege Agents', subtitle: 'Persisted orchestrator state machine.', body: 'Intake, Evidence, Contract, Crosscheck, Challenger, Negotiator, Sentinel. Each agent has a strict schema, quote-verification check, 12-call cap, and automatic Rules-mode fallback.' },
  { title: '6. Prompt-Injection & Data Sovereignty', subtitle: 'Vendor text is untrusted data.', body: 'Hidden instructions in D4 are quarantined with identical V01 scores. Restricted data never leaves Rules mode; Confidential data redacts PII; Vercel sin1 + Supabase ap-southeast-1 keep hosting in Singapore.' },
  { title: '7. Renewal Radar & Demo Clock', subtitle: 'Expiry never slips past silently.', body: 'Advancing the workspace clock +30 days automatically moves ShieldPoint Q1 A->E (R 29.9, BLOCKED G1), flags HireLens renewing while BLOCKED ($82.5k), and logs missed notice deadlines.' },
  { title: '8. Fourth-Party Blast Radius & Sourcing', subtitle: 'See hidden concentration before an outage.', body: 'Northgate Cloud (V06) failure impacts 7 vendors directly (78.8% spend) and 8 including HireLens via Atlas (82.2%) — while Northgate itself lacks an exit plan. Sourcing ranks only eligible bids.' },
  { title: '9. Dual Signatures & SHA-256 Audit Chain', subtitle: 'Evidence signs first. People countersign.', body: 'Server RBAC rejects requester approvals, duplicate signers, and open-gate approvals. Every write locks the workspace row, enforces idempotency, and extends a verifiable SHA-256 hash chain.' },
  { title: '10. Policy Lab & Live Verification', subtitle: 'Preview impact before publishing.', body: 'Lowering the control cap 0.70 -> 0.60 previews 1 recommendation shift (NoteHarbor -> CONDITIONAL) and 5 tier shifts before committing. Verify every number live on /judge and /features.' },
];

export default function PresentationPage() {
  const [idx, setIdx] = useState(0);
  const slide = SLIDES[idx];

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <SiteNav />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="rounded-lg border border-slate-200 bg-white p-8 sm:p-12">
          <div className="flex items-center justify-between text-xs font-mono text-slate-500">
            <span>PRODUCT WALKTHROUGH</span>
            <span className="tabular-nums">
              Slide {idx + 1} / {SLIDES.length}
            </span>
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900 sm:text-3xl">{slide.title}</h1>
          <p className="mt-2 text-base font-semibold text-teal-800">{slide.subtitle}</p>
          <p className="mt-5 text-base leading-relaxed text-slate-700">{slide.body}</p>

          <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-5">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => setIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 rounded border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Previous
            </button>
            <div className="flex gap-1">
              {SLIDES.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Slide ${i + 1}`}
                  onClick={() => setIdx(i)}
                  className={`h-2 w-5 rounded-full ${i === idx ? 'bg-teal-700' : 'bg-slate-200'}`}
                />
              ))}
            </div>
            <button
              type="button"
              disabled={idx === SLIDES.length - 1}
              onClick={() => setIdx((i) => Math.min(SLIDES.length - 1, i + 1))}
              className="inline-flex items-center gap-1 rounded bg-teal-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
