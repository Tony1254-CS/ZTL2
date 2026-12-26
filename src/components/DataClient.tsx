'use client';

import { useState } from 'react';
import { Database, Download, ShieldAlert, Trash2 } from 'lucide-react';
import { WorkspaceState } from '@/lib/workspace-types';
import { SiteNav } from './SiteNav';

const TABLES = [
  'workspaces', 'sessions', 'vendors', 'requests', 'answers', 'documents', 'chunks', 'findings',
  'contradictions', 'assessments', 'contracts', 'clauses', 'dependencies', 'bids', 'decisions',
  'signatures', 'conditions', 'tasks', 'policy_versions', 'agent_runs', 'agent_steps',
  'memory_items', 'model_egress', 'audit_events', 'idempotency_keys + automation_rules',
];

export function DataClient({
  initialState,
  persistence,
}: {
  initialState: WorkspaceState;
  persistence: { mode: string; region: string; serverEnforced: boolean };
}) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const eraseWorkspace = async () => {
    const res = await fetch('/api/workspace/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'erase' }),
    });
    const data = await res.json();
    if (data.ok) {
      setStatusMsg('Private workspace deleted and session cookie cleared (Right to Erasure executed).');
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <SiteNav />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-slate-200 bg-white p-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Data Schema, Lineage, Classification &amp; Egress Ledger
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Persistence: <code className="text-[11px]">{persistence.mode}</code> · Actual hosting region:{' '}
              <strong>{persistence.region}</strong>. Do not paste real confidential data into this public demo.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/audit/export"
              className="inline-flex items-center gap-1.5 rounded bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export workspace JSON
            </a>
            <button
              type="button"
              onClick={eraseWorkspace}
              className="inline-flex items-center gap-1.5 rounded border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-900 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete my workspace
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="rounded border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-950">
            {statusMsg}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Database className="h-4 w-4 text-teal-700" aria-hidden="true" />
              Postgres Schema (Keyed by workspace_id, id)
            </h2>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {TABLES.map((t) => (
                <span
                  key={t}
                  className="rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-800"
                >
                  {t}
                </span>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-600">
              All tables enforce <code className="text-[11px]">ENABLE ROW LEVEL SECURITY</code> with zero public policies. Full-text search uses <code className="text-[11px]">chunks.fts</code> (GIN-indexed <code className="text-[11px]">tsvector</code>).
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <ShieldAlert className="h-4 w-4 text-teal-700" aria-hidden="true" />
              Classification, Residency &amp; Retention
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-slate-700">
              <li><strong>Public / Internal:</strong> Eligible for gateway extraction with verbatim quote verification.</li>
              <li><strong>Confidential:</strong> Emails, phones, accounts, and personal names redacted prior to model egress.</li>
              <li><strong>Restricted:</strong> Never transmitted to any model; strictly processed in local Rules mode.</li>
              <li><strong>Residency Policy:</strong> Meridian Delta Bank permits Restricted data only in Bangladesh or Singapore. Hosting verified at Singapore (<code className="text-[11px]">sin1 / ap-southeast-1</code>).</li>
              <li><strong>Retention:</strong> Private demo workspaces idle for 14 days are automatically purged by Postgres.</li>
            </ul>
          </div>
        </div>

        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">
            Model Egress Ledger ({initialState.modelEgress.length} recorded call(s))
          </h2>
          {initialState.modelEgress.length === 0 ? (
            <p className="mt-2 text-xs text-slate-600">
              No outbound model egress calls recorded yet in this workspace (everything ran locally in Rules mode).
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-3 py-2">Purpose</th>
                    <th className="px-3 py-2">Docs</th>
                    <th className="px-3 py-2">Class</th>
                    <th className="px-3 py-2">Redactions</th>
                    <th className="px-3 py-2">Model</th>
                    <th className="px-3 py-2">Tokens</th>
                    <th className="px-3 py-2">Region</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {initialState.modelEgress.map((e) => (
                    <tr key={e.id}>
                      <td className="px-3 py-2 font-medium">{e.purpose}</td>
                      <td className="px-3 py-2 font-mono">{e.documentIds.join(', ')}</td>
                      <td className="px-3 py-2">{e.classification}</td>
                      <td className="px-3 py-2 font-mono tabular-nums">{e.redactionCount}</td>
                      <td className="px-3 py-2 font-mono">{e.model}</td>
                      <td className="px-3 py-2 font-mono tabular-nums">{e.tokens}</td>
                      <td className="px-3 py-2 font-mono">{e.region}</td>
                      <td className="px-3 py-2 font-mono">{e.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
