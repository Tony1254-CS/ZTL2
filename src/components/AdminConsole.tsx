'use client';

import { useState } from 'react';
import { CheckCircle2, Cpu, Lock, Power, ShieldAlert, Sliders } from 'lucide-react';
import { PERMISSION_MATRIX } from '@/lib/governance';
import { PERSONA_META, Persona } from '@/lib/seed-data';
import { WorkspaceState } from '@/lib/workspace-types';
import { SiteNav } from './SiteNav';
import { RecommendationBadge, TierBadge } from './StatusBadge';

export function AdminConsole({
  initialState,
  initialPersona,
  initialIsSeed,
}: {
  initialState: WorkspaceState;
  initialPersona: Persona;
  initialIsSeed: boolean;
}) {
  const [state, setState] = useState<WorkspaceState>(initialState);
  const [persona, setPersona] = useState<Persona>(initialPersona);
  const [isSeed, setIsSeed] = useState(initialIsSeed);
  const [controlCap, setControlCap] = useState<string>('0.60');
  const [publishReason, setPublishReason] = useState(
    'Tighten maximum control mitigation cap from 70% to 60% for high-sensitivity AI and cloud dependencies.'
  );
  const [preview, setPreview] = useState<{
    currentCap: number;
    previewCap: number;
    tierChanges: Array<{ vendorId: string; vendorName: string; beforeTier: string; afterTier: string; beforeResidual: number; afterResidual: number }>;
    recommendationChanges: Array<{ vendorId: string; vendorName: string; beforeRecommendation: string; afterRecommendation: string }>;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const switchPersona = async (p: Persona) => {
    setBusy(true);
    try {
      const res = await fetch('/api/workspace/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'switch_persona', persona: p }),
      });
      const data = await res.json();
      if (data.ok) {
        setPersona(data.persona);
        if (data.state) setState(data.state);
        setIsSeed(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const runPreview = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/policy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'preview', controlCap: Number(controlCap) }),
      });
      const data = await res.json();
      if (data.ok) setPreview(data.preview);
      else setMsg({ ok: false, text: data.error });
    } finally {
      setBusy(false);
    }
  };

  const runMutation = async (url: string, body: Record<string, unknown>, okText: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...body,
          expectedVersion: state.workspace.version,
          idempotencyKey: `${url}-${Date.now()}`,
        }),
      });
      const data = await res.json();
      if (data.state) {
        setState(data.state);
        setIsSeed(false);
      }
      if (!res.ok || !data.ok) {
        setMsg({ ok: false, text: data.error || 'Action failed' });
      } else {
        setMsg({ ok: true, text: okText });
      }
    } finally {
      setBusy(false);
    }
  };

  const pendingCorrections = state.memoryItems.filter((m) => m.layer === 'correction');
  const actions = Object.keys(PERMISSION_MATRIX.admin) as Array<keyof typeof PERMISSION_MATRIX.admin>;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <SiteNav />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Admin Console — Policy Lab, AI Controls &amp; Automation</h1>
            <p className="mt-1 text-xs text-slate-600">
              {isSeed ? 'Seed (read-only until write)' : `Workspace ${state.workspace.id}`} · Acting as{' '}
              <strong>{PERSONA_META[persona].label}</strong> (Admin persona required for policy/AI/rule mutations).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Acting as persona"
              value={persona}
              disabled={busy}
              onChange={(e) => switchPersona(e.target.value as Persona)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              {(Object.keys(PERSONA_META) as Persona[]).map((p) => (
                <option key={p} value={p}>
                  {PERSONA_META[p].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {msg && (
          <div
            role="status"
            className={`rounded-md border px-4 py-2.5 text-xs font-medium ${
              msg.ok ? 'border-emerald-300 bg-emerald-50 text-emerald-950' : 'border-red-300 bg-red-50 text-red-950'
            }`}
          >
            {msg.text}
          </div>
        )}

        {/* AI Kill Switch & Egress Controls */}
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Power className="h-4 w-4 text-teal-700" aria-hidden="true" />
                Server AI Kill Switch &amp; Quotas
              </h2>
              <span
                className={`rounded border px-2.5 py-0.5 text-xs font-bold ${
                  state.workspace.aiEnabled
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-red-300 bg-red-50 text-red-900'
                }`}
              >
                {state.workspace.aiEnabled ? 'LIVE AI ALLOWED' : 'KILL SWITCH ACTIVE (RULES MODE)'}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-600">
              Stops all outbound Vercel AI Gateway calls at the server. Product remains 100% functional in deterministic Rules mode. Daily workspace cap: {state.workspace.dailyModelCalls}/20 calls (500/day site-wide).
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runMutation(
                    '/api/admin',
                    { action: 'toggle_ai', enabled: !state.workspace.aiEnabled },
                    state.workspace.aiEnabled ? 'AI Kill Switch activated — Rules mode enforced.' : 'Live AI re-enabled.'
                  )
                }
                className={`rounded px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                  state.workspace.aiEnabled ? 'bg-red-700 hover:bg-red-800' : 'bg-teal-700 hover:bg-teal-800'
                }`}
              >
                {state.workspace.aiEnabled ? 'Activate AI Kill Switch' : 'Re-enable Live AI'}
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Cpu className="h-4 w-4 text-teal-700" aria-hidden="true" />
              Memory Correction Rules (Pending Admin Approval)
            </h2>
            <div className="mt-3 space-y-2">
              {pendingCorrections.map((m) => (
                <div key={m.id} className="rounded border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{m.title}</span>
                    {m.active ? (
                      <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Approved
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runMutation(
                            '/api/admin',
                            { action: 'approve_memory', memoryId: m.id },
                            `Approved memory rule ${m.id}.`
                          )
                        }
                        className="rounded bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                      >
                        Approve rule
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-slate-600">{m.content}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Policy Lab */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Sliders className="h-4 w-4 text-teal-700" aria-hidden="true" />
                Policy Lab — Preview &amp; Publish Versioned Risk Rules
              </h2>
              <p className="text-xs text-slate-600">
                Active Policy: <strong>{state.workspace.activePolicyId}</strong> (Control mitigation cap ={' '}
                <span className="font-mono font-bold">
                  {state.policyVersions.find((p) => p.id === state.workspace.activePolicyId)?.controlCap ?? 0.7}
                </span>
                ). Try lowering the cap to <code className="text-[11px]">0.60</code> and previewing impact.
              </p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700">Control Mitigation Cap (0.00 – 1.00)</label>
              <input
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={controlCap}
                onChange={(e) => setControlCap(e.target.value)}
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700">Publish Reason (recorded in audit chain)</label>
              <input
                type="text"
                value={publishReason}
                onChange={(e) => setPublishReason(e.target.value)}
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={runPreview}
              className="rounded border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Preview impact
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runMutation(
                  '/api/policy',
                  { action: 'publish', controlCap: Number(controlCap), reason: publishReason },
                  `Published policy version with controlCap=${controlCap}.`
                )
              }
              className="rounded bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              Publish policy version
            </button>
          </div>

          {preview && (
            <div className="rounded-md border border-teal-200 bg-teal-50/50 p-4 text-xs space-y-3">
              <div className="font-bold text-teal-950">
                Preview: Cap {preview.currentCap} → {preview.previewCap} ·{' '}
                {preview.recommendationChanges.length} recommendation change(s) ·{' '}
                {preview.tierChanges.length} tier change(s)
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded border border-slate-200 bg-white p-3">
                  <div className="font-semibold text-slate-700">Recommendation Changes</div>
                  {preview.recommendationChanges.length === 0 ? (
                    <p className="mt-1 text-slate-500">None</p>
                  ) : (
                    <ul className="mt-1.5 space-y-1">
                      {preview.recommendationChanges.map((r) => (
                        <li key={r.vendorId} className="flex items-center justify-between">
                          <span className="font-semibold">
                            {r.vendorId} · {r.vendorName}
                          </span>
                          <span className="flex items-center gap-1">
                            <RecommendationBadge recommendation={r.beforeRecommendation} /> →{' '}
                            <RecommendationBadge recommendation={r.afterRecommendation} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="rounded border border-slate-200 bg-white p-3">
                  <div className="font-semibold text-slate-700">Tier Changes</div>
                  <ul className="mt-1.5 space-y-1">
                    {preview.tierChanges.map((r) => (
                      <li key={r.vendorId} className="flex items-center justify-between">
                        <span className="font-semibold">
                          {r.vendorId} · {r.vendorName} ({r.beforeResidual} → {r.afterResidual})
                        </span>
                        <span className="flex items-center gap-1">
                          <TierBadge tier={r.beforeTier} /> → <TierBadge tier={r.afterTier} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Automation Rules */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">Automation Rules &amp; Scheduled Jobs</h2>
          <p className="mt-1 text-xs text-slate-600">
            Failed jobs retry twice then queue for review. No external email or webhook is sent.
          </p>
          <div className="mt-3 grid gap-2.5 md:grid-cols-2">
            {state.automationRules.map((r) => (
              <div key={r.id} className="rounded border border-slate-200 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">
                    <span className="font-mono text-teal-800">{r.id}</span> · {r.name}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runMutation(
                        '/api/admin',
                        { action: 'toggle_rule', ruleId: r.id },
                        `Toggled ${r.id}.`
                      )
                    }
                    className={`rounded px-2.5 py-0.5 text-[11px] font-bold ${
                      r.enabled
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {r.enabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div className="mt-1 text-slate-600">Trigger: {r.trigger}</div>
                <div className="text-slate-600">Action: {r.action}</div>
                <div className="mt-1 font-mono text-[10px] text-slate-500">
                  Last run: {r.lastRunAt ?? '—'} · Status: {r.lastStatus} · Retries: {r.retries}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Server-Enforced Permission Matrix */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Lock className="h-4 w-4 text-teal-700" aria-hidden="true" />
            Server-Enforced Permission Matrix (7 Personas)
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-2 py-2 font-semibold">Action</th>
                  {(Object.keys(PERSONA_META) as Persona[]).map((p) => (
                    <th key={p} className="px-2 py-2 font-semibold">
                      {PERSONA_META[p].shortLabel}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {actions.map((act) => (
                  <tr key={act}>
                    <td className="px-2 py-1.5 font-mono font-semibold text-slate-800">{act}</td>
                    {(Object.keys(PERSONA_META) as Persona[]).map((p) => {
                      const allowed = PERMISSION_MATRIX[p][act];
                      return (
                        <td key={p} className="px-2 py-1.5 font-mono">
                          {allowed ? (
                            <span className="text-emerald-800 font-bold">ALLOW</span>
                          ) : (
                            <span className="text-slate-400">DENY</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
