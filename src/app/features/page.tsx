import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { SiteNav } from '@/components/SiteNav';
import { FEATURE_CLAIMS } from '@/lib/claims';

export const metadata: Metadata = {
  title: '18 Verifiable Features — Countersign',
};

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <SiteNav />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h1 className="text-2xl font-bold text-slate-900">
            18 Verifiable Feature Claims
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Every claim below works in a fresh private window, in Rules mode, within 60 seconds. Each card links directly to the live feature with exact verification steps.
          </p>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {FEATURE_CLAIMS.map((item) => (
            <article
              key={item.number}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-teal-50 px-2 py-0.5 font-mono text-xs font-bold text-teal-900 ring-1 ring-teal-200">
                    Claim #{item.number}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {item.status}
                  </span>
                </div>
                <h2 className="mt-2.5 text-base font-bold text-slate-900">{item.claim}</h2>
                <ol className="mt-3 list-decimal space-y-1 pl-4 text-xs text-slate-700">
                  {item.steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
                <div className="mt-3 rounded border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-800">
                  <span className="font-semibold">Expected result:</span> {item.expectedResult}
                </div>
              </div>

              <div className="mt-4 pt-2">
                <Link
                  href={item.tryHref}
                  className="inline-flex items-center gap-1.5 rounded bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <span>Try it: {item.tryLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
