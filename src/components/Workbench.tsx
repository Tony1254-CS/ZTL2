'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BarChart3,
  Bot,
  Calendar,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  Download,
  FileText,
  FolderOpen,
  GitBranch,
  Inbox,
  Mail,
  Network,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  computePortfolioAnalytics,
  computeRenewalDetails,
  computeSourcingComparison,
  formatUsd,
} from '@/lib/engine';
import { PERSONA_META, Persona } from '@/lib/seed-data';
import { WorkspaceState } from '@/lib/workspace-types';
import { BlastRadiusView } from './BlastRadiusView';
import { SiteNav } from './SiteNav';
import { ClauseStatusBadge, ModeBadge, RecommendationBadge, TierBadge } from './StatusBadge';
import { VendorDetailView, VendorSubTab } from './VendorDetailView';

export type WorkbenchTab =
  | 'portfolio'
  | 'requests'
  | 'vendors'
  | 'contracts'
  | 'renewals'
  | 'blast'
  | 'sourcing'
  | 'analytics'
  | 'copilot'
  | 'memory';

interface Props {
  initialState: WorkspaceState;
  initialPersona: Persona;
  initialIsSeed: boolean;
  initialTab?: WorkbenchTab;
  initialVendorId?: string;
  initialSubTab?: VendorSubTab;
  show90sGuide?: boolean;
}

export function Workbench({
  initialState,
  initialPersona,
  initialIsSeed,
  initialTab = 'portfolio',
  initialVendorId = 'V01',
  initialSubTab = 'overview',
  show90sGuide = false,
}: Props) {
  const [state, setState] = useState<WorkspaceState>(initialState);
  const [persona, setPersona] = useState<Persona>(initialPersona);
  const [isSeed, setIsSeed] = useState<boolean>(initialIsSeed);
  const [tab, setTab] = useState<WorkbenchTab>(initialTab);
  const [selectedVendorId, setSelectedVendorId] = useState<string>(initialVendorId);
  const [subTab, setSubTab] = useState<VendorSubTab>(initialSubTab);
  const [guideOpen, setGuideOpen] = useState<boolean>(show90sGuide);
  const [busy, setBusy] = useState<boolean>(false);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [portfolioFilter, setPortfolioFilter] = useState<'all' | 'contracted' | 'bidders'>('all');

  // Intake form
  const [reqName, setReqName] = useState('DhakaLedger AI');
  const [reqService, setReqService] = useState('Automated KYC document verification');
  const [reqDesc, setReqDesc] = useState(
    'AI assistant extracting customer NID and bank statements for Dhaka branch onboarding.'
  );
  const [reqSpend, setReqSpend] = useState('120000');

  // Renewal notice preview
  const [noticeVendorId, setNoticeVendorId] = useState<string | null>(null);

  // Analytics drill-down
  const [analyticsDrill, setAnalyticsDrill] = useState<'all' | 'top3' | 'expiry' | 'blocked'>('all');

  // Copilot
  const [copilotQuery, setCopilotQuery] = useState('');
  const [copilotAnswer, setCopilotAnswer] = useState<{
    mode: string;
    answer: string;
    refused: boolean;
    citations: Array<{ documentId: string; vendorId: string; title: string; quote: string }>;
  } | null>(null);

  // Memory editing
  const [memEditId, setMemEditId] = useState<string | null>(null);
  const [memEditContent, setMemEditContent] = useState('');
  const [newMemTitle, setNewMemTitle] = useState('');
  const [newMemContent, setNewMemContent] = useState('');

  // Sync initial persona on mount if opened via /demo-user or /demo-admin
  useEffect(() => {
    setPersona(initialPersona);
  }, [initialPersona]);

  const runMutation = useCallback(
    async (url: string, body: Record<string, unknown>, successMsg?: string) => {
      setBusy(true);
      setBanner(null);
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...body,
            expectedVersion: state.workspace.version,
            idempotencyKey: `${url}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          }),
        });
        const data = await res.json();
        if (data.state) {
          setState(data.state);
          setIsSeed(false);
        }
        if (!res.ok || !data.ok) {
          const errMsg = data.error || `Request failed (${res.status})`;
          setBanner({ kind: 'err', text: errMsg });
          return { ok: false, error: errMsg };
        }
        if (successMsg) {
          setBanner({ kind: 'ok', text: successMsg });
        }
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Network error';
        setBanner({ kind: 'err', text: msg });
        return { ok: false, error: msg };
      } finally {
        setBusy(false);
      }
    },
    [state.workspace.version]
  );

  const handleSwitchPersona = useCallback(async (nextPersona: Persona) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch('/api/workspace/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'switch_persona', persona: nextPersona }),
      });
      const data = await res.json();
      if (data.ok) {
        setPersona(data.persona);
        if (data.state) setState(data.state);
        setIsSeed(false);
        setBanner({
          kind: 'ok',
          text: `Now acting as ${PERSONA_META[nextPersona].label} (${PERSONA_META[nextPersona].holderName}).`,
        });
      }
    } finally {
      setBusy(false);
    }
  }, []);

  const handleResetWorkspace = async () => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch('/api/workspace/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset', persona }),
      });
      const data = await res.json();
      if (data.ok && data.state) {
        setState(data.state);
        setIsSeed(false);
        setSelectedVendorId('V01');
        setBanner({ kind: 'ok', text: 'Workspace reset to clean seed state (2026-12-26).' });
      }
    } finally {
      setBusy(false);
    }
  };

  const latestAssessmentMap = useMemo(() => {
    const map = new Map<string, WorkspaceState['assessments'][number]>();
    for (const a of state.assessments) {
      const prev = map.get(a.vendorId);
      if (!prev || a.version > prev.version) map.set(a.vendorId, a);
    }
    return map;
  }, [state.assessments]);

  const latestDecisionMap = useMemo(() => {
    const map = new Map<string, WorkspaceState['decisions'][number]>();
    for (const d of state.decisions) {
      const prev = map.get(d.vendorId);
      if (!prev || d.version > prev.version) map.set(d.vendorId, d);
    }
    return map;
  }, [state.decisions]);

  const selectedVendor =
    state.vendors.find((v) => v.id === selectedVendorId) ?? state.vendors[0];

  const v01 = state.vendors.find((v) => v.id === 'V01');
  const v01Asm = latestAssessmentMap.get('V01');
  const v01Dec = latestDecisionMap.get('V01');
  const v01PendingD5 = state.findings.some(
    (f) => f.vendorId === 'V01' && f.documentId === 'DOC-V01-D5' && f.status === 'pending'
  );
  const v01RefusalLogged = state.auditEvents.some(
    (e) => e.eventType === 'APPROVAL_REFUSED' && e.entityId.includes('V01')
  );

  const contractedVendors = useMemo(
    () => state.vendors.filter((v) => v.isContracted),
    [state.vendors]
  );
  const analytics = useMemo(
    () => computePortfolioAnalytics(contractedVendors),
    [contractedVendors]
  );

  const sourcingRanked = useMemo(() => {
    return computeSourcingComparison(
      state.bids.map((b) => {
        const v = state.vendors.find((x) => x.id === b.vendorId)!;
        const asm = latestAssessmentMap.get(b.vendorId);
        return {
          vendorId: b.vendorId,
          vendorName: v?.name ?? b.vendorId,
          threeYearCostUsd: b.threeYearCostUsd,
          fitScore: b.fitScore,
          residual: asm?.residual ?? 100,
          recommendation: asm?.recommendation ?? 'BLOCKED',
        };
      })
    );
  }, [state.bids, state.vendors, latestAssessmentMap]);

  const filteredVendors = useMemo(() => {
    return state.vendors.filter((v) => {
      if (portfolioFilter === 'contracted') return v.isContracted;
      if (portfolioFilter === 'bidders') return !v.isContracted;
      return true;
    });
  }, [state.vendors, portfolioFilter]);

  const tabs: Array<{ id: WorkbenchTab; label: string }> = [
    { id: 'portfolio', label: 'Portfolio' },
    { id: 'requests', label: 'Requests' },
    { id: 'vendors', label: `Vendor (${selectedVendor?.id ?? 'V01'})` },
    { id: 'contracts', label: 'Contracts' },
    { id: 'renewals', label: 'Renewals' },
    { id: 'blast', label: 'Blast Radius' },
    { id: 'sourcing', label: 'Sourcing' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'copilot', label: 'Copilot' },
    { id: 'memory', label: 'Memory' },
  ];

  const runCopilot = async (q: string) => {
    setBusy(true);
    setCopilotQuery(q);
    try {
      const res = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      const data = await res.json();
      if (data.ok && data.response) {
        setCopilotAnswer(data.response);
      } else {
        setBanner({ kind: 'err', text: data.error || 'Copilot error' });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <SiteNav />

      {/* Workspace Governance Strip */}
      <div className="border-b border-slate-200 bg-slate-100/90">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 py-1 font-mono font-semibold text-slate-900 tabular-nums">
              <Calendar className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              As of: {state.workspace.asOf}
            </span>
            <div className="inline-flex items-center gap-1">
              {[7, 30, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runMutation(
                      '/api/clock',
                      { days: d },
                      `Advanced demo clock by +${d} days.`
                    )
                  }
                  className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  +{d}d
                </button>
              ))}
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold ${
                state.workspace.aiEnabled
                  ? 'border-teal-200 bg-teal-50 text-teal-900'
                  : 'border-amber-300 bg-amber-50 text-amber-950'
              }`}
            >
              <Cpu className="h-3 w-3" aria-hidden="true" />
              {state.workspace.aiEnabled ? 'AI: Gateway + Rules fallback' : 'AI Kill Switch ON (Rules mode)'}
            </span>
            <span className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-600">
              {isSeed ? 'Seed (read-only until 1st write)' : `Private: ${state.workspace.id.slice(0, 11)} · v${state.workspace.version}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label htmlFor="acting-as-select" className="font-semibold text-slate-700">
              Acting as:
            </label>
            <select
              id="acting-as-select"
              value={persona}
              disabled={busy}
              onChange={(e) => handleSwitchPersona(e.target.value as Persona)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900"
            >
              {(Object.keys(PERSONA_META) as Persona[]).map((p) => (
                <option key={p} value={p}>
                  {PERSONA_META[p].label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setGuideOpen((v) => !v)}
              className="rounded border border-teal-300 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-900 hover:bg-teal-100"
            >
              {guideOpen ? 'Hide 90s Guide' : '90s Case Guide'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleResetWorkspace}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset my workspace
            </button>
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 pb-2 text-[11px] text-slate-500 sm:px-6">
          Anyone may switch personas in this public demo; production enforces SSO with MFA and server-side RBAC.
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        {/* Closable 90-Second Case Guide */}
        {guideOpen && (
          <section
            aria-label="90-second guided walkthrough"
            className="mb-5 rounded-lg border border-teal-300 bg-teal-50/70 p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-teal-950">
                  90-Second Guided Case: ScribeWell AI (V01)
                </h2>
                <p className="text-xs text-teal-900">
                  Walk through contradiction detection, server-enforced gate refusal, D5 remediation (54.2 → 34.4), dual signatures, and receipt verification.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close 90-second guide"
                className="rounded p-1 text-teal-900 hover:bg-teal-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedVendorId('V01');
                  setTab('vendors');
                  setSubTab('crosscheck');
                }}
                className="flex items-center justify-between rounded border border-teal-200 bg-white p-2.5 text-left text-xs hover:border-teal-500"
              >
                <span>1. Inspect V01 contradictions &amp; D4 injection</span>
                <span className="font-mono font-bold text-teal-800">Open</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setSelectedVendorId('V01');
                  setTab('vendors');
                  setSubTab('decision');
                  await runMutation('/api/vendors/V01/decision', {
                    action: 'approve',
                    reason: 'Attempting approval while gates open',
                  });
                }}
                className="flex items-center justify-between rounded border border-teal-200 bg-white p-2.5 text-left text-xs hover:border-teal-500"
              >
                <span>2. Try Approve while BLOCKED (refused)</span>
                <span className="font-mono font-bold text-teal-800">
                  {v01RefusalLogged ? 'Done' : 'Test'}
                </span>
              </button>
              <button
                type="button"
                disabled={busy || Boolean(v01?.d5Loaded)}
                onClick={async () => {
                  setSelectedVendorId('V01');
                  setTab('vendors');
                  setSubTab('evidence');
                  await runMutation(
                    '/api/vendors/V01/documents',
                    { action: 'load_d5' },
                    'D5 vendor response loaded into Evidence Desk.'
                  );
                }}
                className="flex items-center justify-between rounded border border-teal-200 bg-white p-2.5 text-left text-xs hover:border-teal-500 disabled:opacity-60"
              >
                <span>3. Load D5 vendor response</span>
                <span className="font-mono font-bold text-teal-800">
                  {v01?.d5Loaded ? 'Loaded' : 'Load D5'}
                </span>
              </button>
              <button
                type="button"
                disabled={busy || !v01PendingD5}
                onClick={async () => {
                  const ids = state.findings
                    .filter((f) => f.vendorId === 'V01' && f.status === 'pending')
                    .map((f) => f.id);
                  await runMutation(
                    '/api/vendors/V01/findings',
                    { findingIds: ids },
                    'Accepted D5 findings — V01 Residual fell 54.2 -> 34.4 (APPROVE)!'
                  );
                  setSelectedVendorId('V01');
                  setTab('vendors');
                  setSubTab('score');
                }}
                className="flex items-center justify-between rounded border border-teal-200 bg-white p-2.5 text-left text-xs hover:border-teal-500 disabled:opacity-60"
              >
                <span>4. Accept D5 findings (54.2 → 34.4)</span>
                <span className="font-mono font-bold text-teal-800">
                  {v01Asm?.residual === 34.4 ? '34.4 OK' : 'Accept'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedVendorId('V01');
                  setTab('vendors');
                  setSubTab('decision');
                }}
                className="flex items-center justify-between rounded border border-teal-200 bg-white p-2.5 text-left text-xs hover:border-teal-500"
              >
                <span>5. Countersign as Risk + Procurement Approver</span>
                <span className="font-mono font-bold text-teal-800">
                  {v01Dec?.outcome === 'APPROVED' ? 'APPROVED' : 'Sign'}
                </span>
              </button>
              <Link
                href="/audit"
                className="flex items-center justify-between rounded border border-teal-200 bg-white p-2.5 text-left text-xs hover:border-teal-500"
              >
                <span>6. Verify receipt &amp; chain in /audit</span>
                <span className="font-mono font-bold text-teal-800">/audit →</span>
              </Link>
            </div>
          </section>
        )}

        {/* Action Feedback Banner */}
        {banner && (
          <div
            role="status"
            className={`mb-4 flex items-center justify-between gap-3 rounded-md border px-4 py-2.5 text-xs font-medium ${
              banner.kind === 'err'
                ? 'border-red-300 bg-red-50 text-red-950'
                : 'border-emerald-300 bg-emerald-50 text-emerald-950'
            }`}
          >
            <span>{banner.text}</span>
            <button type="button" onClick={() => setBanner(null)} aria-label="Dismiss message">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Main Workbench Tabs */}
        <div
          role="tablist"
          aria-label="Workbench sections"
          className="mb-5 flex gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-white p-1.5"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: PORTFOLIO */}
        {tab === 'portfolio' && (
          <div className="space-y-4">
            {/* Executive Summary Strip */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Contracted Spend
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  ${(analytics.totalContractedUsd / 1000).toLocaleString()}k
                </div>
                <div className="mt-0.5 text-xs text-slate-600">
                  Across {analytics.contractedCount} contracted suppliers
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Concentration (HHI)
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {analytics.hhi.toLocaleString()}
                </div>
                <div className="mt-0.5 text-xs text-slate-600">
                  Top 3 vendors: {analytics.topThreeSharePct}% of spend
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Gate-Blocked Vendors
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-red-800 tabular-nums">
                  {
                    state.vendors.filter(
                      (v) => latestAssessmentMap.get(v.id)?.recommendation === 'BLOCKED'
                    ).length
                  }
                </div>
                <div className="mt-0.5 text-xs text-slate-600">
                  Hard gates prevent award or renewal
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Open Tasks &amp; Escalations
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-amber-800 tabular-nums">
                  {state.tasks.filter((t) => t.status !== 'done').length}
                </div>
                <div className="mt-0.5 text-xs text-slate-600">
                  {state.tasks.filter((t) => t.escalated).length} escalated notice/expiry items
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
              <div>
                <h1 className="text-lg font-bold text-slate-900">
                  Vendor Risk &amp; Procurement Portfolio ({state.vendors.length})
                </h1>
                <p className="text-xs text-slate-600">
                  11 contracted suppliers (${(analytics.totalContractedUsd / 1000).toLocaleString()}k annual spend) plus{' '}
                  {state.vendors.length - contractedVendors.length} bidders. Select any row to inspect evidence, clauses, and gates.
                </p>
              </div>
              <div className="flex gap-1.5">
                {(['all', 'contracted', 'bidders'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setPortfolioFilter(f)}
                    className={`rounded border px-3 py-1.5 text-xs font-semibold capitalize ${
                      portfolioFilter === f
                        ? 'border-teal-700 bg-teal-50 text-teal-900'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto rounded-lg border border-slate-200 bg-white md:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-3 py-2.5 font-semibold">Vendor</th>
                    <th className="px-3 py-2.5 font-semibold">Type</th>
                    <th className="px-3 py-2.5 font-semibold">Spend/yr</th>
                    <th className="px-3 py-2.5 font-semibold">Inherent (I)</th>
                    <th className="px-3 py-2.5 font-semibold">Residual (R)</th>
                    <th className="px-3 py-2.5 font-semibold">Coverage</th>
                    <th className="px-3 py-2.5 font-semibold">Gates</th>
                    <th className="px-3 py-2.5 font-semibold">Result</th>
                    <th className="px-3 py-2.5 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredVendors.map((v) => {
                    const asm = latestAssessmentMap.get(v.id);
                    return (
                      <tr key={v.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">
                            <span className="font-mono text-teal-800">{v.id}</span> · {v.name}
                          </div>
                          <div className="text-[11px] text-slate-500">{v.service}</div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {v.isContracted ? 'Contracted' : 'Bidder'}
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-slate-800">
                          {formatUsd(v.annualSpendUsd)}
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums">{asm?.inherent ?? '—'}</td>
                        <td className="px-3 py-2.5 font-mono font-bold tabular-nums text-slate-900">
                          {asm?.residual ?? '—'}
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums">{asm?.coverage ?? 0}%</td>
                        <td className="px-3 py-2.5 font-mono text-red-800">
                          {asm?.gates.length ? asm.gates.join(' ') : '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          {asm && <RecommendationBadge recommendation={asm.recommendation} />}
                        </td>
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedVendorId(v.id);
                              setTab('vendors');
                              setSubTab('overview');
                            }}
                            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards (360px safe) */}
            <div className="grid gap-3 md:hidden">
              {filteredVendors.map((v) => {
                const asm = latestAssessmentMap.get(v.id);
                return (
                  <div key={v.id} className="rounded-lg border border-slate-200 bg-white p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          <span className="font-mono text-teal-800">{v.id}</span> · {v.name}
                        </div>
                        <div className="text-xs text-slate-600">{v.service}</div>
                      </div>
                      {asm && <RecommendationBadge recommendation={asm.recommendation} />}
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 rounded bg-slate-50 p-2 text-xs tabular-nums">
                      <div>
                        <span className="block text-[10px] text-slate-500">I / R</span>
                        <span className="font-mono font-bold">
                          {asm?.inherent}/{asm?.residual}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500">Cov</span>
                        <span className="font-mono font-bold">{asm?.coverage}%</span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500">Spend</span>
                        <span className="font-mono font-bold">{formatUsd(v.annualSpendUsd)}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedVendorId(v.id);
                        setTab('vendors');
                        setSubTab('overview');
                      }}
                      className="mt-3 w-full rounded bg-slate-900 py-2 text-xs font-semibold text-white"
                    >
                      Inspect {v.name}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: REQUESTS (Onboarding Intake) */}
        {tab === 'requests' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Plus className="h-4 w-4 text-teal-700" aria-hidden="true" />
                New Vendor Onboarding Request
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Plain-language intake runs deterministic triage, calculates preliminary inherent risk, and scaffolds a risk-adapted questionnaire.
              </p>
              <div className="mt-4 space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700">Vendor Name</label>
                  <input
                    type="text"
                    value={reqName}
                    onChange={(e) => setReqName(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">Service</label>
                  <input
                    type="text"
                    value={reqService}
                    onChange={(e) => setReqService(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">Annual Value (USD)</label>
                  <input
                    type="number"
                    value={reqSpend}
                    onChange={(e) => setReqSpend(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">Use Case &amp; Data Scope</label>
                  <textarea
                    rows={3}
                    value={reqDesc}
                    onChange={(e) => setReqDesc(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 p-2.5"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const r = await runMutation(
                      '/api/requests',
                      {
                        name: reqName,
                        service: reqService,
                        description: reqDesc,
                        annualSpendUsd: Number(reqSpend),
                      },
                      `Created onboarding request for ${reqName}.`
                    );
                    if (r.ok) {
                      setTab('requests');
                    }
                  }}
                  className="rounded bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  Submit onboarding request
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Inbox className="h-4 w-4 text-teal-700" aria-hidden="true" />
                Active Onboarding Requests ({state.requests.length})
              </h2>
              <div className="mt-3 space-y-2.5">
                {state.requests.map((r) => (
                  <div key={r.id} className="rounded border border-slate-200 bg-slate-50/70 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-teal-800">
                        {r.id} · {r.vendorId}
                      </span>
                      <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] ring-1 ring-slate-200">
                        {r.status}
                      </span>
                    </div>
                    <div className="mt-1 font-semibold text-slate-900">{r.title}</div>
                    <p className="mt-0.5 text-slate-600">{r.description}</p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span>Proposed spend: {formatUsd(r.proposedSpendUsd)}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedVendorId(r.vendorId);
                          setTab('vendors');
                          setSubTab('questionnaire');
                        }}
                        className="font-semibold text-teal-800 underline"
                      >
                        Open vendor &amp; questionnaire →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: VENDOR DETAIL WORKBENCH */}
        {tab === 'vendors' && selectedVendor && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs">
              <span className="font-semibold text-slate-600">Select Vendor:</span>
              <select
                aria-label="Select vendor"
                value={selectedVendor.id}
                onChange={(e) => setSelectedVendorId(e.target.value)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-900"
              >
                {state.vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.id} — {v.name} ({v.service})
                  </option>
                ))}
              </select>
            </div>
            <VendorDetailView
              state={state}
              persona={persona}
              vendor={selectedVendor}
              subTab={subTab}
              onSubTabChange={setSubTab}
              busy={busy}
              onAction={runMutation}
              onSwitchPersona={handleSwitchPersona}
            />
          </div>
        )}

        {/* TAB 4: CONTRACTS (C1-C10) */}
        {tab === 'contracts' && (
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Contract Clause Intelligence (DORA Article 30 Benchmark · C1–C10)
                </h2>
                <p className="text-xs text-slate-600">
                  Flagship V01 ScribeWell AI clause-by-clause review with risk, redline, and fallback side by side.
                </p>
              </div>
              <span className="rounded border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs">
                Showing V01 ScribeWell AI ({state.clauses.filter((c) => c.vendorId === 'V01').length} clauses)
              </span>
            </div>

            <div className="space-y-3">
              {state.clauses
                .filter((c) => c.vendorId === 'V01')
                .map((c) => (
                  <div key={c.id} className="rounded border border-slate-200 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-teal-800">{c.clauseCode}</span>
                        <span className="text-sm font-bold text-slate-900">{c.title}</span>
                        <span className="text-[11px] text-slate-500">{c.doraRef}</span>
                      </div>
                      <ClauseStatusBadge status={c.status} />
                    </div>
                    <div className="mt-3 grid gap-3 lg:grid-cols-4">
                      <div className="rounded bg-slate-50 p-2.5">
                        <div className="font-semibold text-slate-500">Extracted Clause</div>
                        <div className="mt-1 italic text-slate-800">
                          {c.quote ? `"${c.quote}"` : 'No corresponding clause in draft MSA.'}
                        </div>
                      </div>
                      <div className="rounded bg-slate-50 p-2.5">
                        <div className="font-semibold text-slate-500">Risk</div>
                        <div className="mt-1 text-slate-800">{c.riskSummary}</div>
                      </div>
                      <div className="rounded bg-teal-50/60 p-2.5">
                        <div className="font-semibold text-teal-900">Preferred Redline</div>
                        <div className="mt-1 text-teal-950">{c.redlineText}</div>
                      </div>
                      <div className="rounded bg-slate-50 p-2.5">
                        <div className="font-semibold text-slate-600">Fallback Position</div>
                        <div className="mt-1 text-slate-800">{c.fallbackText}</div>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* TAB 5: RENEWAL RADAR */}
        {tab === 'renewals' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-5">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <Clock className="h-5 w-5 text-teal-700" aria-hidden="true" />
                  Renewal Radar &amp; Notice Deadlines (as of {state.workspace.asOf})
                </h2>
                <p className="text-xs text-slate-600">
                  Notice deadline = renewal date − notice days. Advancing the clock runs Sentinel checks for expiries and renewals.
                </p>
              </div>
              <div className="flex gap-2">
                {[7, 30, 90].map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runMutation('/api/clock', { days: d }, `Advanced clock +${d} days.`)
                    }
                    className="rounded bg-slate-900 px-3 py-1.5 font-mono text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    Advance +{d} days
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {contractedVendors
                .filter((v) => v.renewalDate && v.noticeDays !== null && v.upliftPct !== null)
                .map((v) => {
                  const ren = computeRenewalDetails(
                    state.workspace.asOf,
                    v.renewalDate!,
                    v.noticeDays!,
                    v.annualSpendUsd,
                    v.upliftPct!
                  );
                  const asm = latestAssessmentMap.get(v.id);
                  return { v, ren, asm };
                })
                .sort((a, b) => a.ren.daysUntilNotice - b.ren.daysUntilNotice)
                .map(({ v, ren, asm }) => (
                  <div
                    key={v.id}
                    className={`rounded-lg border bg-white p-4 ${
                      ren.noticeMissed
                        ? 'border-red-300'
                        : ren.daysUntilNotice <= 20
                          ? 'border-amber-300'
                          : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          <span className="font-mono text-teal-800">{v.id}</span> · {v.name}
                        </div>
                        <div className="text-xs text-slate-600">{v.service}</div>
                      </div>
                      {asm && <RecommendationBadge recommendation={asm.recommendation} />}
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 rounded bg-slate-50 p-2.5 text-xs tabular-nums">
                      <div>
                        <span className="block text-[10px] text-slate-500">Notice Deadline</span>
                        <span className="font-mono font-bold text-slate-900">{ren.noticeDeadline}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500">Window</span>
                        <span
                          className={`font-mono font-bold ${
                            ren.noticeMissed ? 'text-red-800' : 'text-teal-800'
                          }`}
                        >
                          {ren.noticeMissed
                            ? `Missed by ${Math.abs(ren.daysUntilNotice)}d`
                            : `Due in ${ren.daysUntilNotice}d`}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500">Renewal Date</span>
                        <span className="font-mono text-slate-800">
                          {v.renewalDate} {ren.renewed ? '(Renewed)' : ''}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500">Next-Yr Cost (+{v.upliftPct}%)</span>
                        <span className="font-mono font-bold text-slate-900">
                          {formatUsd(ren.nextYearCostUsd)}
                        </span>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setNoticeVendorId(noticeVendorId === v.id ? null : v.id)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        Draft notice
                      </button>
                      <a
                        href={`/api/renewals/${v.id}/ics`}
                        className="inline-flex items-center gap-1 rounded border border-teal-300 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Export .ics
                      </a>
                    </div>
                    {noticeVendorId === v.id && (
                      <div className="mt-3 rounded border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-800">
                        <div className="font-bold">Draft Non-Renewal / Renegotiation Notice (Not Sent Externally)</div>
                        <p className="mt-1">
                          To: {v.name} Account Team — Meridian Delta Bank hereby provides formal notice prior to{' '}
                          {ren.noticeDeadline} regarding the {v.renewalDate} renewal term. Renewal is conditioned on resolving open risk gates ({asm?.gates.join(', ') || 'none'}) and capping uplift.
                        </p>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* TAB 6: BLAST RADIUS */}
        {tab === 'blast' && <BlastRadiusView state={state} />}

        {/* TAB 7: SOURCING COMPARISON */}
        {tab === 'sourcing' && (
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Scale className="h-5 w-5 text-teal-700" aria-hidden="true" />
                Sourcing Comparison — Call Notes &amp; AI Summarization RFP
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Only <code className="text-[11px]">APPROVE</code> or <code className="text-[11px]">CONDITIONAL</code> bids are ranked. Formula:{' '}
                <code className="text-[11px]">Score = 40 × lowest_eligible_cost / cost + 35 × fit / 100 + 25 × (1 − R / 100)</code>.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {sourcingRanked.map((b, idx) => (
                <div
                  key={b.vendorId}
                  className={`rounded-lg border p-4 ${
                    b.eligible && idx === 0
                      ? 'border-teal-400 bg-teal-50/40'
                      : b.eligible
                        ? 'border-slate-200 bg-white'
                        : 'border-slate-200 bg-slate-50 opacity-90'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-slate-600">
                      {b.eligible ? `RANK #${idx + 1}` : 'EXCLUDED'}
                    </span>
                    <RecommendationBadge recommendation={b.recommendation} />
                  </div>
                  <h3 className="mt-2 text-base font-bold text-slate-900">
                    {b.vendorId} · {b.vendorName}
                  </h3>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs tabular-nums">
                    <div>
                      <span className="block text-[10px] text-slate-500">3-Yr Cost</span>
                      <span className="font-mono font-bold">{formatUsd(b.threeYearCostUsd)}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">Fit</span>
                      <span className="font-mono font-bold">{b.fitScore}/100</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">Residual R</span>
                      <span className="font-mono font-bold">{b.residual}</span>
                    </div>
                  </div>
                  <div className="mt-4 rounded border border-slate-200 bg-white p-2.5">
                    {b.eligible ? (
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs font-medium text-slate-600">Composite Score</span>
                        <span className="font-mono text-2xl font-bold text-teal-800 tabular-nums">
                          {b.compositeScore}
                        </span>
                      </div>
                    ) : (
                      <p className="text-xs text-red-900">{b.exclusionReason}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 8: ANALYTICS */}
        {tab === 'analytics' && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                onClick={() => setAnalyticsDrill('all')}
                className={`rounded-lg border bg-white p-4 text-left transition-colors ${
                  analyticsDrill === 'all' ? 'border-teal-600 ring-1 ring-teal-600' : 'border-slate-200'
                }`}
              >
                <div className="text-xs font-medium text-slate-500">Contracted Spend ({analytics.contractedCount} vendors)</div>
                <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  ${(analytics.totalContractedUsd / 1000).toLocaleString()}k
                </div>
                <div className="mt-1 text-[11px] text-teal-800">Click to inspect all 11 rows</div>
              </button>
              <button
                type="button"
                onClick={() => setAnalyticsDrill('top3')}
                className={`rounded-lg border bg-white p-4 text-left transition-colors ${
                  analyticsDrill === 'top3' ? 'border-teal-600 ring-1 ring-teal-600' : 'border-slate-200'
                }`}
              >
                <div className="text-xs font-medium text-slate-500">Spend Concentration (HHI)</div>
                <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {analytics.hhi.toLocaleString()}
                </div>
                <div className="mt-1 text-[11px] text-teal-800">Moderate concentration · drill down</div>
              </button>
              <button
                type="button"
                onClick={() => setAnalyticsDrill('top3')}
                className="rounded-lg border border-slate-200 bg-white p-4 text-left hover:border-teal-500"
              >
                <div className="text-xs font-medium text-slate-500">Top 3 Vendor Share</div>
                <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {analytics.topThreeSharePct}%
                </div>
                <div className="mt-1 text-[11px] text-slate-600">Northgate, PayStream, OmniVoice</div>
              </button>
              <button
                type="button"
                onClick={() => setAnalyticsDrill('blocked')}
                className={`rounded-lg border bg-white p-4 text-left transition-colors ${
                  analyticsDrill === 'blocked' ? 'border-teal-600 ring-1 ring-teal-600' : 'border-slate-200'
                }`}
              >
                <div className="text-xs font-medium text-slate-500">Expiring / Blocked Watch</div>
                <div className="mt-1 font-mono text-2xl font-bold text-red-800 tabular-nums">
                  {
                    contractedVendors.filter(
                      (v) => latestAssessmentMap.get(v.id)?.recommendation === 'BLOCKED'
                    ).length
                  }{' '}
                  blocked
                </div>
                <div className="mt-1 text-[11px] text-teal-800">Click to inspect remediation rows</div>
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <BarChart3 className="h-4 w-4 text-teal-700" aria-hidden="true" />
                Contracted Spend vs Residual Risk (Drill-down: {analyticsDrill})
              </h3>
              <div className="mt-3 space-y-2">
                {contractedVendors
                  .filter((v) => {
                    if (analyticsDrill === 'top3') {
                      return analytics.topThreeVendors.some((t) => t.id === v.id);
                    }
                    if (analyticsDrill === 'blocked') {
                      return latestAssessmentMap.get(v.id)?.recommendation === 'BLOCKED';
                    }
                    return true;
                  })
                  .sort((a, b) => b.annualSpendUsd - a.annualSpendUsd)
                  .map((v) => {
                    const asm = latestAssessmentMap.get(v.id);
                    const pct = Math.round((v.annualSpendUsd / 610000) * 100);
                    return (
                      <div key={v.id} className="rounded border border-slate-200 p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            <span className="font-mono text-teal-800">{v.id}</span> · {v.name} ({v.service})
                          </span>
                          <div className="flex items-center gap-2 tabular-nums">
                            <span className="font-mono font-bold">{formatUsd(v.annualSpendUsd)}</span>
                            <span className="font-mono text-slate-600">R {asm?.residual}</span>
                            {asm && <RecommendationBadge recommendation={asm.recommendation} />}
                          </div>
                        </div>
                        <div className="mt-2 h-2 w-full rounded bg-slate-100">
                          <div className="h-2 rounded bg-teal-700" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 9: COPILOT */}
        {tab === 'copilot' && (
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Bot className="h-5 w-5 text-teal-700" aria-hidden="true" />
                Cited Evidence Copilot (Postgres FTS + Engine Calculations)
              </h2>
              <p className="text-xs text-slate-600">
                Answers only from stored chunks and deterministic engine functions. Refuses with &ldquo;Not found in the evidence&rdquo; when unsupported.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                'Why is ScribeWell blocked?',
                'Which suppliers fail if Northgate goes down?',
                "What is ShieldPoint's cyber insurance limit?",
              ].map((starter) => (
                <button
                  key={starter}
                  type="button"
                  disabled={busy}
                  onClick={() => runCopilot(starter)}
                  className="rounded border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-950 hover:bg-teal-100 disabled:opacity-50"
                >
                  {starter}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (copilotQuery.trim()) runCopilot(copilotQuery.trim());
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={copilotQuery}
                onChange={(e) => setCopilotQuery(e.target.value)}
                placeholder="Ask about vendor gates, quotes, dependencies, or evidence..."
                className="flex-1 rounded border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy || !copilotQuery.trim()}
                className="inline-flex items-center gap-1.5 rounded bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                Ask
              </button>
            </form>

            {copilotAnswer && (
              <div
                className={`rounded-md border p-4 text-xs ${
                  copilotAnswer.refused
                    ? 'border-amber-300 bg-amber-50/70'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <ModeBadge mode={copilotAnswer.mode} />
                  {copilotAnswer.refused && (
                    <span className="font-bold text-amber-950">Refused — unsupported by evidence</span>
                  )}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-900">{copilotAnswer.answer}</p>
                {copilotAnswer.citations.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    <div className="font-semibold text-slate-600">Cited Sources:</div>
                    {copilotAnswer.citations.map((c, i) => (
                      <div key={i} className="rounded border border-slate-200 bg-white p-2.5">
                        <span className="font-mono font-bold text-teal-800">
                          [{c.documentId}] {c.title}
                        </span>
                        <div className="mt-0.5 italic text-slate-800">&ldquo;{c.quote}&rdquo;</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 10: MEMORY (4 LAYERS) */}
        {tab === 'memory' && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Database className="h-5 w-5 text-teal-700" aria-hidden="true" />
                Four-Layer Governance Memory ({state.memoryItems.length} items)
              </h2>
              <p className="text-xs text-slate-600">
                Case, Vendor, Precedent, and Correction layers. Correction rules remain inactive until approved by Admin. Memory never overrides current evidence or policy.
              </p>

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {state.memoryItems.map((m) => (
                  <div key={m.id} className="rounded border border-slate-200 p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-slate-800">
                          {m.layer}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                            m.supersededBy
                              ? 'bg-slate-200 text-slate-600'
                              : m.active
                                ? 'bg-emerald-50 text-emerald-900'
                                : 'bg-amber-50 text-amber-900'
                          }`}
                        >
                          {m.supersededBy ? `Superseded by ${m.supersededBy}` : m.active ? 'Active' : 'Pending Admin Approval'}
                        </span>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setMemEditId(memEditId === m.id ? null : m.id);
                            setMemEditContent(m.content);
                          }}
                          className="rounded border border-slate-300 px-2 py-0.5 text-[11px] font-medium hover:bg-slate-50"
                        >
                          Correct
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runMutation(
                              '/api/admin',
                              { action: 'forget_memory', memoryId: m.id },
                              `Forgot memory item ${m.id}.`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-0.5 text-[11px] font-medium text-red-800 hover:bg-red-50"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          Forget
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 font-bold text-slate-900">{m.title}</div>
                    {memEditId === m.id ? (
                      <div className="mt-2 flex gap-2">
                        <input
                          type="text"
                          value={memEditContent}
                          onChange={(e) => setMemEditContent(e.target.value)}
                          className="flex-1 rounded border border-slate-300 px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            await runMutation(
                              '/api/admin',
                              { action: 'edit_memory', memoryId: m.id, content: memEditContent },
                              'Updated memory item.'
                            );
                            setMemEditId(null);
                          }}
                          className="rounded bg-teal-700 px-3 py-1 font-semibold text-white"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <p className="mt-1 text-slate-700">{m.content}</p>
                    )}
                    {m.sourceQuote && (
                      <blockquote className="mt-2 border-l-2 border-slate-300 pl-2 italic text-slate-600">
                        &ldquo;{m.sourceQuote}&rdquo;
                      </blockquote>
                    )}
                    <div className="mt-2 font-mono text-[10px] text-slate-500">
                      validFrom: {m.validFrom ?? '—'} · validTo: {m.validTo ?? 'open'}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900">Propose Analyst Correction Memory</h3>
              <div className="mt-3 grid gap-2 sm:grid-cols-3 text-xs">
                <input
                  type="text"
                  value={newMemTitle}
                  onChange={(e) => setNewMemTitle(e.target.value)}
                  placeholder="Rule title"
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  type="text"
                  value={newMemContent}
                  onChange={(e) => setNewMemContent(e.target.value)}
                  placeholder="Correction rule description (inactive until Admin approves)"
                  className="sm:col-span-2 rounded border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <button
                type="button"
                disabled={busy || !newMemTitle.trim() || !newMemContent.trim()}
                onClick={async () => {
                  const r = await runMutation(
                    '/api/admin',
                    { action: 'add_memory', layer: 'correction', title: newMemTitle, content: newMemContent },
                    'Added correction rule (pending Admin approval).'
                  );
                  if (r.ok) {
                    setNewMemTitle('');
                    setNewMemContent('');
                  }
                }}
                className="mt-2 rounded bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                Add correction proposal
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
