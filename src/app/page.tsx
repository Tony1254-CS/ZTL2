import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Lock,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { SiteNav } from '@/components/SiteNav';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <SiteNav />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        {/* Hero */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-teal-800">
            <span className="inline-flex items-center gap-1.5 rounded border border-teal-200 bg-teal-50 px-2.5 py-1">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Meridian Delta Bank · Dhaka (Fictional Demo)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-600">
              AI finds · Code calculates · People decide
            </span>
          </div>

          <h1 className="mt-5 max-w-3xl text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-[2.6rem] lg:leading-[1.15]">
            Buyers approve vendors on the vendor&apos;s own word. Countersign reads the contract too.
          </h1>

          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
            The questionnaire says &ldquo;we never train on your data&rdquo;, the draft contract says the opposite,
            and nobody reads both before signing. Countersign extracts verbatim quoted claims from questionnaires,
            assurance reports, and contracts, calculates deterministic risk and six hard gates in code, and
            requires separate Evidence and People signatures.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/app?case=90s"
              className="inline-flex items-center gap-2 rounded bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-800"
            >
              <span>Run the 90-second case</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/app"
              className="inline-flex items-center gap-2 rounded border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Open full workbench
            </Link>
            <Link
              href="/judge"
              className="inline-flex items-center gap-2 rounded border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Verify golden checks (/judge)
            </Link>
          </div>
        </section>

        {/* ScribeWell Contradiction Spotlight */}
        <section className="mt-8 rounded-lg border border-slate-200 bg-white p-6 sm:p-8" aria-labelledby="contradiction-heading">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">
                Flagship Case V01 · ScribeWell AI (Call Notes, $96k/yr)
              </p>
              <h2 id="contradiction-heading" className="mt-1 text-xl font-bold text-slate-900">
                Two quotes that should stop a signature
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded border border-red-200 bg-red-50 px-2.5 py-1 font-mono text-xs font-semibold text-red-900 tabular-nums">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                BLOCKED · G1 G2 G3 G5
              </span>
              <span className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 tabular-nums">
                Inherent 81.3 · Residual 54.2 → 34.4 after D5
              </span>
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {/* Questionnaire D1 */}
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>D1: Vendor Questionnaire Claim</span>
                <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600 ring-1 ring-slate-200">
                  DOC-V01-D1
                </span>
              </div>
              <blockquote className="mt-3 border-l-2 border-teal-700 pl-3 text-sm font-medium text-slate-900">
                &ldquo;We never use customer data to train our models.&rdquo;
              </blockquote>
              <blockquote className="mt-2.5 border-l-2 border-teal-700 pl-3 text-sm text-slate-800">
                &ldquo;All customer data is stored and processed in Singapore only.&rdquo;
              </blockquote>
              <blockquote className="mt-2.5 border-l-2 border-teal-700 pl-3 text-sm text-slate-800">
                &ldquo;We notify customers of security incidents within 24 hours.&rdquo;
              </blockquote>
            </div>

            {/* Contract D3 + Subprocessor D4 */}
            <div className="rounded-md border border-red-200 bg-red-50/50 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-red-900">
                <span>D3 Draft Contract &amp; D4 Subprocessor Register</span>
                <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-red-800 ring-1 ring-red-200">
                  3 Contradictions · Q8, Q6, Q4
                </span>
              </div>
              <blockquote className="mt-3 border-l-2 border-red-700 pl-3 text-sm font-medium text-slate-900">
                §4.2 &ldquo;Provider may use de-identified Customer Content to improve its models and services.&rdquo;
              </blockquote>
              <blockquote className="mt-2.5 border-l-2 border-red-700 pl-3 text-sm text-slate-900">
                D4 &ldquo;Overflow transcription is performed by Cedar Speech in Virginia, United States.&rdquo;
              </blockquote>
              <blockquote className="mt-2.5 border-l-2 border-red-700 pl-3 text-sm text-slate-900">
                §7.1 &ldquo;Provider will notify Customer of a confirmed Security Incident within ten (10) business days.&rdquo;
              </blockquote>
            </div>
          </div>

          {/* Dual signature slot preview */}
          <div className="mt-5 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded border border-slate-200 bg-white p-3.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Signature Slot 1 · Evidence
                </p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">
                  Locked until gates pass &amp; coverage ≥ 60%
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Current coverage <span className="font-mono font-semibold tabular-nums">44%</span>; gates{' '}
                  <span className="font-mono font-semibold">G1 G2 G3 G5</span> open. No person can override a gate.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded border border-slate-200 bg-white p-3.5">
              <Scale className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Signature Slot 2 · People (2 Required)
                </p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">
                  Risk Approver + Procurement Approver
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Inherent <span className="font-mono font-semibold tabular-nums">81.3 ≥ 60</span> requires two
                  distinct accountable approvers with written reasons and a tamper-evident SHA-256 receipt.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Three governance pillars */}
        <section className="mt-8 grid gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FileSearch className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>AI finds — never scores</span>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Seven least-privilege agents extract claims, draft redlines, and challenge weak evidence. Every
              statement is verified as an exact substring of the source document or dropped.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <CheckCircle2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>Code calculates — zero drift</span>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              One pure TypeScript engine (<code className="text-xs">engine.ts</code>) computes inherent risk,
              weighted control effectiveness, 70% cap, six hard gates, renewal dates, blast radius, and sourcing scores.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>People decide — with receipts</span>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Server-enforced separation of duties blocks requesters, duplicate approvers, and open-gate approvals.
              Every decision creates an immutable version and SHA-256 audit chain event.
            </p>
          </div>
        </section>

        {/* Quick links */}
        <section className="mt-8 rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold text-slate-900">Explore every surface</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-4">
            {[
              { href: '/demo-user', label: 'Open as Requester (/demo-user)', desc: 'New onboarding request ready' },
              { href: '/demo-admin', label: 'Open as Admin (/demo-admin)', desc: 'Policy Lab, AI kill switch & rules' },
              { href: '/features', label: '18 Feature Claims (/features)', desc: 'Every claim with Try-it link' },
              { href: '/audit', label: 'Audit & Replay (/audit)', desc: 'Verify chain & tamper test' },
              { href: '/data', label: 'Data & Egress (/data)', desc: '25 tables, FTS, classification' },
              { href: '/security', label: 'Security & RLS (/security)', desc: 'Threat model & RBAC matrix' },
              { href: '/architecture', label: 'Architecture (/architecture)', desc: 'Layer, agent & data-flow diagrams' },
              { href: '/pitchdeck', label: 'Pitch Deck & ROI (/pitchdeck)', desc: '10 slides + editable ROI model' },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded border border-slate-200 bg-slate-50/70 p-3 transition-colors hover:border-teal-300 hover:bg-teal-50/40"
              >
                <div className="text-xs font-semibold text-slate-900">{item.label}</div>
                <div className="mt-0.5 text-xs text-slate-600">{item.desc}</div>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
