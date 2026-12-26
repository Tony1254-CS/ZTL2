'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SiteNav } from '@/components/SiteNav';

const PITCH_SLIDES = [
  { title: '1. Problem', body: 'Mid-market & regulated banks run vendor questionnaires and legal contract reviews in separate silos. AI vendors exploit this gap—claiming zero model training in questionnaires while reserving model-improvement rights in §4.2.' },
  { title: '2. Target Buyer', body: 'Regional and Tier-1 regulated institutions (exemplified by Meridian Delta Bank in Dhaka): CROs, Third-Party Risk Committees, General Counsel, and Procurement Heads facing DORA, EU AI Act, and local PDPO accountability.' },
  { title: '3. Wedge', body: 'The 90-second Contradiction & Clause Check: drop in a vendor questionnaire + draft MSA + subprocessor list and immediately surface quote-verified contradictions and hard-gate blocks before signing.' },
  { title: '4. Competitive Landscape (By Category)', body: 'Legacy TPRM suites (OneTrust, Archer): form-heavy questionnaires, weak contract crosscheck. CLM tools (Ironclad, DocuSign CLM): clause redlining without risk math or fourth-party blast radius. Countersign unifies both under deterministic gates.' },
  { title: '5. Pricing Hypothesis (Assumption)', body: 'Assumption for modeling: Platform license $48,000/yr base (up to 100 active vendors) + $350 per deep AI-assisted reassessment pack. Designed to stay below 15% of avoided auto-renewal & remediation costs.' },
  { title: '6. Interactive ROI Calculator (Assumptions Labeled)', body: 'Adjust the illustrative assumptions below to model annual hours saved, avoided unwanted auto-renewals, and faster cycle times.' },
  { title: '7. Why Now', body: 'EU AI Act Annex III high-risk duties (Dec 2027), DORA Article 30 vendor contract mandates, and rapid SaaS-to-AI feature creep mean every procurement ticket now carries AI training and residency risk.' },
  { title: '8. Key Risks & Mitigations', body: 'Risk: AI hallucinations in contract reading -> Mitigation: 100% verbatim quote verification & deterministic engine. Risk: Model provider outages -> Mitigation: Full Rules-mode parity & kill switch.' },
  { title: '9. Go-To-Market Plan', body: 'Phase 1: Design-partner audit sprints with 5 regional banks using existing vendor packs. Phase 2: Self-serve Contradiction Check wedge. Phase 3: Continuous Sentinel renewal & fourth-party monitoring.' },
  { title: '10. Ask & Readiness', body: 'Live working product verified end-to-end on Postgres RLS in Singapore with 18 live feature claims, deterministic golden tests, and full audit replay.' },
];

export default function PitchDeckPage() {
  const [idx, setIdx] = useState(0);
  const [vendorsPerYr, setVendorsPerYr] = useState(40);
  const [hoursSavedPerVendor, setHoursSavedPerVendor] = useState(14);
  const [hourlyRateUsd, setHourlyRateUsd] = useState(85);
  const [avoidedRenewalsUsd, setAvoidedRenewalsUsd] = useState(65000);
  const [licenseUsd, setLicenseUsd] = useState(48000);

  const laborSavings = vendorsPerYr * hoursSavedPerVendor * hourlyRateUsd;
  const totalBenefit = laborSavings + avoidedRenewalsUsd;
  const netValue = totalBenefit - licenseUsd;
  const roiPct = licenseUsd > 0 ? Math.round((netValue / licenseUsd) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <SiteNav />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
        <div className="rounded-lg border border-slate-200 bg-white p-8">
          <div className="flex items-center justify-between text-xs font-mono text-slate-500">
            <span>COMMERCIAL PITCH DECK (ASSUMPTIONS LABELED)</span>
            <span className="tabular-nums">Slide {idx + 1} / {PITCH_SLIDES.length}</span>
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">{PITCH_SLIDES[idx].title}</h1>
          <p className="mt-3 text-base leading-relaxed text-slate-700">{PITCH_SLIDES[idx].body}</p>

          {idx === 5 && (
            <div className="mt-6 rounded-md border border-teal-200 bg-teal-50/50 p-5 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wide text-teal-900">
                Editable ROI Model (Illustrative Assumptions Only — Not Observed Customer Figures)
              </div>
              <div className="grid gap-3 sm:grid-cols-3 text-xs">
                <label className="block">
                  <span className="font-semibold text-slate-700">Reviews / year</span>
                  <input type="number" value={vendorsPerYr} onChange={(e) => setVendorsPerYr(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono" />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700">Hours saved / review</span>
                  <input type="number" value={hoursSavedPerVendor} onChange={(e) => setHoursSavedPerVendor(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono" />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700">Analyst+Legal $/hr</span>
                  <input type="number" value={hourlyRateUsd} onChange={(e) => setHourlyRateUsd(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono" />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700">Avoided renewal leakage ($/yr)</span>
                  <input type="number" value={avoidedRenewalsUsd} onChange={(e) => setAvoidedRenewalsUsd(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono" />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700">Assumed license ($/yr)</span>
                  <input type="number" value={licenseUsd} onChange={(e) => setLicenseUsd(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono" />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-3 rounded border border-slate-200 bg-white p-3 text-xs tabular-nums">
                <div>
                  <span className="text-slate-500">Gross Annual Value</span>
                  <div className="font-mono text-lg font-bold text-slate-900">${totalBenefit.toLocaleString()}</div>
                </div>
                <div>
                  <span className="text-slate-500">Net Benefit</span>
                  <div className="font-mono text-lg font-bold text-teal-800">${netValue.toLocaleString()}</div>
                </div>
                <div>
                  <span className="text-slate-500">Estimated ROI</span>
                  <div className="font-mono text-lg font-bold text-teal-800">{roiPct}%</div>
                </div>
              </div>
            </div>
          )}

          <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-5">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => setIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 rounded border border-slate-300 px-3 py-2 text-xs font-semibold disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
            </button>
            <button
              type="button"
              disabled={idx === PITCH_SLIDES.length - 1}
              onClick={() => setIdx((i) => Math.min(PITCH_SLIDES.length - 1, i + 1))}
              className="inline-flex items-center gap-1 rounded bg-teal-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
            >
              Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
