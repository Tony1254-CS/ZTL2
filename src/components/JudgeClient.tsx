'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Play, ShieldCheck, XCircle } from 'lucide-react';
import { SiteNav } from './SiteNav';

interface JudgeReport {
  goldenVendors: Array<{ id: string; name: string; actual: string; expected: string; pass: boolean }>;
  milestones: Array<{ name: string; pass: boolean }>;
  aiEval: {
    cases: Array<{
      id: string;
      category: string;
      title: string;
      rulesModePassed: boolean;
      rulesModeDetail: string;
      liveAiStatus: string;
      liveAiDetail: string;
    }>;
    rulesScore: string;
    liveAiScore: string;
  };
  allGoldenPassed: boolean;
}

export function JudgeClient({ initialReport }: { initialReport: JudgeReport }) {
  const [report, setReport] = useState<JudgeReport>(initialReport);
  const [running, setRunning] = useState(false);

  const runLiveChecks = async () => {
    setRunning(true);
    try {
      const res = await fetch('/api/judge/run', { method: 'POST' });
      const data = await res.json();
      if (data.ok) setReport(data);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <SiteNav />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Judge Verification &amp; AI Evaluation
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Every judging criterion linked directly to live proof, deterministic golden-table checks, and the 8-case AI evaluation suite.
            </p>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={runLiveChecks}
            className="inline-flex items-center gap-2 rounded bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            {running ? 'Running checks...' : 'Run checks'}
          </button>
        </div>

        {/* Criteria links */}
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { title: 'AI finds. Code calculates. People decide.', href: '/app?case=90s', desc: '90-second V01 contradiction & dual-signature proof' },
            { title: '18 Feature Claims (Rules mode)', href: '/features', desc: 'Try-it links for every single feature claim' },
            { title: 'Tamper-evident Audit & Replay', href: '/audit', desc: 'SHA-256 chain verify, replay decision, tamper test' },
            { title: 'RLS Postgres & RBAC Enforcement', href: '/security', desc: '25 RLS tables, permission matrix, injection defence' },
            { title: 'Data Lineage & Egress Ledger', href: '/data', desc: 'Classification, redaction, retention, export/delete' },
            { title: 'Architecture & Failure Modes', href: '/architecture', desc: 'Layer, 7-agent state machine & data-flow diagrams' },
          ].map((c) => (
            <Link
              key={c.title}
              href={c.href}
              className="rounded-lg border border-slate-200 bg-white p-4 hover:border-teal-400"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>{c.title}</span>
              </div>
              <p className="mt-1 text-xs text-slate-600">{c.desc}</p>
            </Link>
          ))}
        </section>

        {/* Golden Results */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Golden Engine &amp; Scenario Checks (Sections 5, 6, 9, 10)
            </h2>
            <span
              className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-bold ${
                report.allGoldenPassed
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-red-300 bg-red-50 text-red-900'
              }`}
            >
              {report.allGoldenPassed ? 'ALL GOLDEN CHECKS PASSED' : 'FAILURE DETECTED'}
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {report.milestones.map((m) => (
              <div
                key={m.name}
                className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              >
                <span className="font-medium text-slate-800">{m.name}</span>
                {m.pass ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                )}
              </div>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-3 py-2 font-semibold">Vendor</th>
                  <th className="px-3 py-2 font-semibold">Expected (I/R/Cov/Result)</th>
                  <th className="px-3 py-2 font-semibold">Computed</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {report.goldenVendors.map((v) => (
                  <tr key={v.id}>
                    <td className="px-3 py-2 font-semibold text-slate-900">
                      <span className="font-mono text-teal-800">{v.id}</span> · {v.name}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-700">{v.expected}</td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-900">{v.actual}</td>
                    <td className="px-3 py-2 font-semibold">
                      {v.pass ? (
                        <span className="text-emerald-800">PASS</span>
                      ) : (
                        <span className="text-red-800">FAIL</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 8-Case AI Evaluation */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                8-Case Fixed AI Evaluation (Rules mode vs Live AI)
              </h2>
              <p className="text-xs text-slate-600">
                Reported separately with honest status: Rules mode verified deterministically; Live AI marked &ldquo;not run&rdquo; where gateway billing/credit is absent.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-mono">
              <span className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-900">
                Rules mode: {report.aiEval.rulesScore}
              </span>
              <span className="rounded border border-slate-300 bg-slate-100 px-2.5 py-1 font-semibold text-slate-800">
                Live AI: {report.aiEval.liveAiScore}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            {report.aiEval.cases.map((c) => (
              <div key={c.id} className="rounded border border-slate-200 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">
                    <span className="font-mono text-teal-800">{c.id}</span> · {c.category}: {c.title}
                  </span>
                  <div className="flex gap-2 font-mono text-[11px]">
                    <span className={c.rulesModePassed ? 'font-bold text-emerald-800' : 'text-red-800'}>
                      Rules: {c.rulesModePassed ? 'PASS' : 'FAIL'}
                    </span>
                    <span className="text-slate-600">Live AI: {c.liveAiStatus}</span>
                  </div>
                </div>
                <p className="mt-1 text-slate-600">{c.rulesModeDetail}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
