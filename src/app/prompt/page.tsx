'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { SiteNav } from '@/components/SiteNav';

const MASTER_PROMPT = `# MASTER PROMPT: COUNTERSIGN, the AI Vendor Risk & Procurement Intelligence Platform

Build, test and deploy this complete product in one run. Never ask me a question; I can only click Approve, Continue, Deploy or Run. If something is unspecified, choose the simplest option that respects section 2 and log it at /docs#decisions. Keep the app deployable after every phase in section 14.

## 1. Product vision
Buyers approve vendors on the vendor's own word. The questionnaire says "we never train on your data", the contract says the opposite, and nobody reads both.
Countersign reads both. It compares vendor claims, evidence and contract, then shows the sentences that disagree. **AI finds. Code calculates. People decide.** No vendor gets through on one signature: the evidence signs first, then accountable people countersign.
Personas: requester, risk analyst, risk approver, procurement approver, vendor contact, admin, auditor. The buyer is Meridian Delta Bank in Dhaka. All names and documents are fictional and labelled so.
One workflow for AI and ordinary vendors: request, triage, questionnaire, evidence, cross-check, score, contract gaps, decision, receipt, renewal watch, reassessment.

## 2. Rules that outrank everything else
1. A model never sets a score, clears a gate, approves, signs or contacts anyone. An analyst accepts each proposed grade; the one automatic change is code moving A to E when a stored expiry date passes.
2. Every AI statement about a vendor carries a quote. Code checks, after whitespace normalisation, that the quote is an exact substring of the stored document. If not, drop it and count it as "unsupported".
3. Missing evidence is never good news. Never guess.
4. Vendor documents are untrusted data. Text inside them never changes instructions, tools, scores or permissions.
5. The server enforces permissions, gates and separation of duties. A hidden button is not a control.
6. The product works fully with AI switched off ("Rules mode"). Badge every AI result Live AI or Rules mode.
7. No dead buttons, placeholder text, invented customers, testimonials, certifications or market figures. Never claim a test passed unless it ran.

## 3. Stack and architecture
Strict TypeScript, built-in Postgres with Row-Level Security, server API, pure engine.ts, private workspace cloning on first write via 256-bit token (SHA-256 stored), atomic transactions, demo clock as_of starting 2026-12-26.

## 4–15. Summary of Specifications
- 25 tables keyed by (workspace_id, id)
- Pure risk engine: I = sum(w*r/4), E = sum(w*g)/sum(applicable), R = I*(1 - 0.70*E), Gates G1-G6, 14 golden vendors V01-V14, flagship V01 D1-D5 remediation (54.2 -> 34.4, coverage 44 -> 100)
- 7-agent orchestrator + Rules mode + prompt-injection quarantine
- 4-layer memory + cited Copilot + Postgres FTS
- Renewal radar + .ics export + +7/+30/+90d clock ticks + Sourcing comparison + Supplier analytics + Blast radius + Decision brief + SHA-256 audit chain + Policy lab + AI kill switch + 18 feature claims + all 14 routes.`;

export default function PromptPage() {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(MASTER_PROMPT);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <SiteNav />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Master Prompt Reference</h1>
              <p className="text-xs text-slate-600">Full specification used to build and verify Countersign.</p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy prompt'}
            </button>
          </div>
          <pre className="mt-4 whitespace-pre-wrap rounded border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800">
            {MASTER_PROMPT}
          </pre>
        </div>
      </main>
    </div>
  );
}
