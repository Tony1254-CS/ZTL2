'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  FileText,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  GATE_META,
  Grade,
  QUESTION_META,
  QuestionId,
  formatUsd,
} from '@/lib/engine';
import { DataClassification, PERSONA_META, Persona } from '@/lib/seed-data';
import {
  AssessmentRecord,
  DecisionRecord,
  VendorRecord,
  WorkspaceState,
} from '@/lib/workspace-types';
import {
  ClauseStatusBadge,
  GradePill,
  ModeBadge,
  RecommendationBadge,
  TierBadge,
} from './StatusBadge';

export type VendorSubTab =
  | 'overview'
  | 'questionnaire'
  | 'evidence'
  | 'crosscheck'
  | 'score'
  | 'decision'
  | 'agents';

interface Props {
  state: WorkspaceState;
  persona: Persona;
  vendor: VendorRecord;
  subTab: VendorSubTab;
  onSubTabChange: (t: VendorSubTab) => void;
  busy: boolean;
  onAction: (
    url: string,
    body: Record<string, unknown>,
    successMsg?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onSwitchPersona: (p: Persona) => Promise<void>;
}

export function VendorDetailView({
  state,
  persona,
  vendor,
  subTab,
  onSubTabChange,
  busy,
  onAction,
  onSwitchPersona,
}: Props) {
  const assessment: AssessmentRecord | undefined = state.assessments
    .filter((a) => a.vendorId === vendor.id)
    .sort((a, b) => b.version - a.version)[0];
  const decision: DecisionRecord | undefined = state.decisions
    .filter((d) => d.vendorId === vendor.id)
    .sort((a, b) => b.version - a.version)[0];

  const answers = state.answers.filter((a) => a.vendorId === vendor.id);
  const docs = state.documents.filter((d) => d.vendorId === vendor.id);
  const findings = state.findings.filter((f) => f.vendorId === vendor.id);
  const pendingFindings = findings.filter((f) => f.status === 'pending');
  const contradictions = state.contradictions.filter((c) => c.vendorId === vendor.id);
  const clauses = state.clauses.filter((c) => c.vendorId === vendor.id);
  const signatures = decision
    ? state.signatures.filter((s) => s.decisionId === decision.id)
    : [];
  const peopleSigs = signatures.filter((s) => s.slot === 'people');
  const runs = state.agentRuns.filter((r) => r.vendorId === vendor.id);
  const latestRun = runs[0];
  const latestSteps = latestRun
    ? state.agentSteps.filter((s) => s.runId === latestRun.id).sort((a, b) => a.stepOrder - b.stepOrder)
    : [];

  const [docTitle, setDocTitle] = useState('Supplemental Security Evidence');
  const [docType, setDocType] = useState<'assurance' | 'contract' | 'questionnaire' | 'subprocessor'>('assurance');
  const [docClass, setDocClass] = useState<DataClassification>('Internal');
  const [docContent, setDocContent] = useState('');
  const [approveReason, setApproveReason] = useState(
    'Verified D5 binding addendum resolves all gates and sets 5% uplift condition.'
  );
  const [editClaimMap, setEditClaimMap] = useState<Record<string, { claim: string; notes: string }>>({});
  const [overrideTarget, setOverrideTarget] = useState<Record<string, Grade>>({});

  const quarantinedAll = docs.flatMap((d) => d.quarantineFindings);

  const subTabs: Array<{ id: VendorSubTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'questionnaire', label: 'Questionnaire' },
    { id: 'evidence', label: 'Evidence Desk', count: pendingFindings.length || undefined },
    {
      id: 'crosscheck',
      label: 'Crosscheck',
      count: contradictions.filter((c) => c.status === 'open').length || undefined,
    },
    { id: 'score', label: 'Score & Waterfall' },
    { id: 'decision', label: 'Decision Brief' },
    { id: 'agents', label: 'AI Agents' },
  ];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setDocTitle(file.name);
    setDocContent(text);
  };

  const challengerStep = latestSteps.find((s) => s.agentName === 'Challenger');
  const challengerText =
    (challengerStep?.output?.counterCase as string | undefined) ??
    (assessment && assessment.gates.length > 0
      ? `BLOCKED on ${assessment.gates.join(', ')}. Evidence cannot sign until contradictions and expired assurance are resolved.`
      : `Residual risk is ${assessment?.residual ?? 0} (${assessment?.tier ?? 'Moderate'}). Ensure C10 5% uplift condition is tracked.`);

  return (
    <div className="space-y-4">
      {/* Vendor Header */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                {vendor.id}
              </span>
              <span className="text-xs font-medium text-slate-500">
                {vendor.category} · {vendor.isContracted ? 'Contracted Vendor' : 'Prospective Bidder'}
              </span>
              {assessment && <RecommendationBadge recommendation={assessment.recommendation} />}
              {assessment && <TierBadge tier={assessment.tier} />}
            </div>
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              {vendor.name} — <span className="font-normal text-slate-600">{vendor.service}</span>
            </h2>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-right">
              <div className="text-[11px] font-medium text-slate-500">Inherent</div>
              <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                {assessment?.inherent ?? '—'}
              </div>
            </div>
            <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-right">
              <div className="text-[11px] font-medium text-slate-500">Residual</div>
              <div className="font-mono text-lg font-bold text-teal-800 tabular-nums">
                {assessment?.residual ?? '—'}
              </div>
            </div>
            <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-right">
              <div className="text-[11px] font-medium text-slate-500">Coverage</div>
              <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                {assessment?.coverage ?? 0}%
              </div>
            </div>
            <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-right">
              <div className="text-[11px] font-medium text-slate-500">Annual Value</div>
              <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                {formatUsd(vendor.annualSpendUsd)}
              </div>
            </div>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="mt-5 flex flex-wrap gap-1.5 border-t border-slate-200 pt-3">
          {subTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onSubTabChange(t.id)}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                subTab === t.id
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <span>{t.label}</span>
              {t.count !== undefined && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                    subTab === t.id ? 'bg-teal-900 text-white' : 'bg-red-100 text-red-900'
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-tab Content */}
      {subTab === 'overview' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">Inherent Risk Drivers (0–4 Scale)</h3>
            <div className="mt-3 space-y-2.5 text-xs">
              {[
                ['Data sensitivity (weight 25)', vendor.ratings.dataSensitivity],
                ['Service criticality (weight 20)', vendor.ratings.serviceCriticality],
                ['AI autonomy & impact (weight 20)', vendor.ratings.aiAutonomyImpact],
                ['Access depth (weight 15)', vendor.ratings.accessDepth],
                ['Location & transfer (weight 10)', vendor.ratings.locationTransfer],
                ['Difficulty of replacement (weight 10)', vendor.ratings.replacementDifficulty],
              ].map(([label, val]) => (
                <div key={String(label)}>
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>{label}</span>
                    <span className="font-mono font-bold tabular-nums">{val} / 4</span>
                  </div>
                  <div className="mt-1 h-2 w-full rounded bg-slate-100">
                    <div
                      className="h-2 rounded bg-teal-700"
                      style={{ width: `${(Number(val) / 4) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Next Actions &amp; Governance State</h3>
            {assessment && assessment.gates.length > 0 ? (
              <div className="rounded border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                <div className="font-bold">Open Hard Gates: {assessment.gates.join(', ')}</div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  {assessment.gates.map((g) => (
                    <li key={g}>
                      <span className="font-mono font-bold">{g}</span> ({GATE_META[g].name}):{' '}
                      {GATE_META[g].rule}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="rounded border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                All six hard gates pass. Evidence slot signed automatically; ready for People countersignature.
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {vendor.id === 'V01' && !vendor.d5Loaded && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onAction(
                      `/api/vendors/V01/documents`,
                      { action: 'load_d5' },
                      'Loaded D5 Vendor Remediation Pack — inspect and accept findings in Evidence Desk.'
                    ).then((r) => {
                      if (r.ok) onSubTabChange('evidence');
                    })
                  }
                  className="rounded bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  Load D5 vendor response
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onAction(`/api/vendors/${vendor.id}/agents`, { triggerType: 'manual_run' }, 'Orchestrator run completed.')
                }
                className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Run 7-Agent Orchestrator
              </button>
              <button
                type="button"
                onClick={() => onSubTabChange('decision')}
                className="rounded border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Open Decision Brief
              </button>
            </div>
          </div>
        </div>
      )}

      {subTab === 'questionnaire' && (
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Risk-Adapted Control Questionnaire (Q1–Q12)
              </h3>
              <p className="text-xs text-slate-600">
                Vendor Contact or Risk Analyst can update responses and save progress. Grades only change via accepted findings or analyst review.
              </p>
            </div>
            {persona !== 'vendor_contact' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onSwitchPersona('vendor_contact')}
                className="rounded border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Switch to Vendor Contact view
              </button>
            )}
          </div>

          <div className="mt-4 space-y-3">
            {QUESTION_META.map((q) => {
              const ans = answers.find((a) => a.questionId === q.id);
              const draft = editClaimMap[q.id] ?? {
                claim: ans?.vendorClaim ?? '',
                notes: ans?.notes ?? '',
              };
              return (
                <div key={q.id} className="rounded border border-slate-200 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-teal-800">{q.id}</span>
                      <span className="text-sm font-semibold text-slate-900">{q.title}</span>
                      <span className="font-mono text-xs text-slate-500">w={q.weight}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">
                        {ans?.applicable ? 'Applicable' : 'Not applicable'}
                      </span>
                      <GradePill grade={ans?.grade ?? '-'} />
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{q.description}</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600">
                        Vendor Claim / Quoted Response
                      </label>
                      <input
                        type="text"
                        value={draft.claim}
                        onChange={(e) =>
                          setEditClaimMap((prev) => ({
                            ...prev,
                            [q.id]: { ...draft, claim: e.target.value },
                          }))
                        }
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600">
                        Analyst / Contact Notes
                      </label>
                      <div className="mt-1 flex gap-2">
                        <input
                          type="text"
                          value={draft.notes}
                          onChange={(e) =>
                            setEditClaimMap((prev) => ({
                              ...prev,
                              [q.id]: { ...draft, notes: e.target.value },
                            }))
                          }
                          className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onAction(
                              `/api/vendors/${vendor.id}/questionnaire`,
                              {
                                questionId: q.id,
                                vendorClaim: draft.claim,
                                notes: draft.notes,
                              },
                              `Saved ${q.id} response.`
                            )
                          }
                          className="shrink-0 rounded bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900 disabled:opacity-50"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'evidence' && (
        <div className="space-y-4">
          {/* Prompt Injection Quarantine Alert */}
          {quarantinedAll.length > 0 && (
            <div className="rounded-lg border border-red-300 bg-red-50 p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-red-950">
                <ShieldAlert className="h-4 w-4 text-red-700" aria-hidden="true" />
                Security Finding: Prompt-Injection Passage Quarantined
              </div>
              <p className="mt-1 text-xs text-red-900">
                Vendor documents are untrusted data. The following instruction-like passage was isolated and excluded from scoring:
              </p>
              {quarantinedAll.map((q) => (
                <div key={q.id} className="mt-2 rounded border border-red-200 bg-white p-2.5 font-mono text-xs text-red-900">
                  <div>[{q.documentId}] {q.patternMatched}</div>
                  <div className="mt-1 text-slate-800">&ldquo;{q.passage}&rdquo;</div>
                </div>
              ))}
            </div>
          )}

          {/* Pending Findings to Accept */}
          {pendingFindings.length > 0 && (
            <div className="rounded-lg border border-teal-300 bg-teal-50/70 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-teal-950">
                    Pending Proposed Findings ({pendingFindings.length}) — Human Acceptance Required
                  </h3>
                  <p className="text-xs text-teal-900">
                    Rule 1: Models and rules propose grades with exact quotes; an analyst accepts or overrides each grade.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onAction(
                      `/api/vendors/${vendor.id}/findings`,
                      { findingIds: pendingFindings.map((f) => f.id) },
                      'Accepted all proposed findings and recomputed risk score.'
                    )
                  }
                  className="rounded bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  Accept all {pendingFindings.length} proposed findings
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {pendingFindings.map((f) => (
                  <div key={f.id} className="rounded border border-teal-200 bg-white p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-teal-900">{f.questionId}</span>
                        <span>Proposed:</span>
                        <GradePill grade={f.proposedGrade} />
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                          Certainty: {f.certainty}
                        </span>
                        <ModeBadge mode={f.sourceMode} />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label={`Override grade for ${f.questionId}`}
                          value={overrideTarget[f.id] ?? f.proposedGrade}
                          onChange={(e) =>
                            setOverrideTarget((p) => ({ ...p, [f.id]: e.target.value as Grade }))
                          }
                          className="rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                        >
                          {(['A', 'D', 'E', 'S', 'P', 'N', 'X'] as Grade[]).map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onAction(`/api/vendors/${vendor.id}/findings`, {
                              findingIds: [f.id],
                              overrideGrade: overrideTarget[f.id] ?? f.proposedGrade,
                            })
                          }
                          className="rounded bg-slate-900 px-2.5 py-1 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                        >
                          Accept
                        </button>
                      </div>
                    </div>
                    <blockquote className="mt-2 border-l-2 border-teal-600 pl-2.5 italic text-slate-800">
                      &ldquo;{f.quote}&rdquo;
                    </blockquote>
                    <p className="mt-1 text-slate-600">{f.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Upload / Paste / Load D5 */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">Upload or Paste Vendor Evidence</h3>
                {vendor.id === 'V01' && !vendor.d5Loaded && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onAction(
                        `/api/vendors/V01/documents`,
                        { action: 'load_d5' },
                        'Loaded D5 Vendor Remediation Pack.'
                      )
                    }
                    className="rounded bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                  >
                    Load D5 vendor response
                  </button>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Accepts pasted text, <code className="text-[11px]">.txt</code>, and <code className="text-[11px]">.md</code> files (200 KB max). Do not paste real confidential data.
              </p>
              <div className="mt-3 space-y-2.5">
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="Document title"
                    className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value as typeof docType)}
                    className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="assurance">Assurance report</option>
                    <option value="contract">Contract / addendum</option>
                    <option value="questionnaire">Questionnaire</option>
                    <option value="subprocessor">Subprocessor list</option>
                  </select>
                  <select
                    value={docClass}
                    onChange={(e) => setDocClass(e.target.value as DataClassification)}
                    className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="Public">Public</option>
                    <option value="Internal">Internal</option>
                    <option value="Confidential">Confidential (redacted)</option>
                    <option value="Restricted">Restricted (Rules mode only)</option>
                  </select>
                </div>
                <label className="flex cursor-pointer items-center gap-2 rounded border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-700 hover:bg-slate-100">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Choose .txt or .md file</span>
                  <input type="file" accept=".txt,.md" onChange={handleFileUpload} className="sr-only" />
                </label>
                <textarea
                  rows={4}
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  placeholder='Paste vendor text (e.g., "Supplier may retain and analyse customer inputs to enhance its algorithms.")'
                  className="w-full rounded border border-slate-300 p-2.5 font-mono text-xs text-slate-900"
                />
                <button
                  type="button"
                  disabled={busy || !docContent.trim()}
                  onClick={() =>
                    onAction(
                      `/api/vendors/${vendor.id}/documents`,
                      { title: docTitle, docType, classification: docClass, content: docContent },
                      'Document ingested and quoted findings extracted.'
                    ).then((r) => {
                      if (r.ok) setDocContent('');
                    })
                  }
                  className="rounded bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  Extract quoted findings
                </button>
              </div>
            </div>

            {/* Stored Documents */}
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900">Stored Documents ({docs.length})</h3>
              <div className="mt-3 space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {docs.map((d) => (
                  <details key={d.id} className="rounded border border-slate-200 bg-slate-50/70 p-3">
                    <summary className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-slate-900">
                      <span className="flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                        {d.title}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {d.classification} {d.validTo ? `· valid to ${d.validTo}` : ''}
                      </span>
                    </summary>
                    <pre className="mt-2 whitespace-pre-wrap rounded border border-slate-200 bg-white p-2.5 font-mono text-[11px] text-slate-800">
                      {d.content}
                    </pre>
                  </details>
                ))}
              </div>
            </div>
          </div>

          {/* Accepted Findings */}
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">
              Accepted Findings ({findings.filter((f) => f.status === 'accepted').length})
            </h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {findings
                .filter((f) => f.status === 'accepted')
                .map((f) => (
                  <div key={f.id} className="rounded border border-slate-200 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-slate-900">
                        {f.questionId} · {f.documentId}
                      </span>
                      <GradePill grade={f.acceptedGrade ?? f.proposedGrade} />
                    </div>
                    <blockquote className="mt-1.5 border-l-2 border-teal-600 pl-2 text-slate-800">
                      &ldquo;{f.quote}&rdquo;
                    </blockquote>
                    <p className="mt-1 text-slate-500">{f.reason}</p>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'crosscheck' && (
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">
            Crosscheck Contradictions ({contradictions.length})
          </h3>
          {contradictions.length === 0 ? (
            <p className="mt-2 text-xs text-slate-600">No cross-document contradictions detected for {vendor.name}.</p>
          ) : (
            <div className="mt-4 space-y-4">
              {contradictions.map((c) => (
                <div
                  key={c.id}
                  className={`rounded-md border p-4 ${
                    c.status === 'open' ? 'border-red-200 bg-red-50/40' : 'border-emerald-200 bg-emerald-50/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">{c.questionId}</span>
                      <span className="text-sm font-bold text-slate-900">{c.topic}</span>
                    </div>
                    <span
                      className={`rounded border px-2 py-0.5 text-xs font-semibold uppercase ${
                        c.status === 'open'
                          ? 'border-red-300 bg-red-100 text-red-900'
                          : 'border-emerald-300 bg-emerald-100 text-emerald-900'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <div className="rounded border border-slate-200 bg-white p-3 text-xs">
                      <div className="font-semibold text-slate-500">Claim ({c.claimDocId})</div>
                      <blockquote className="mt-1 font-medium text-slate-900">&ldquo;{c.claimQuote}&rdquo;</blockquote>
                    </div>
                    <div className="rounded border border-slate-200 bg-white p-3 text-xs">
                      <div className="font-semibold text-slate-500">Counter-Evidence ({c.counterDocId})</div>
                      <blockquote className="mt-1 font-medium text-slate-900">&ldquo;{c.counterQuote}&rdquo;</blockquote>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-slate-700">{c.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'score' && assessment && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-2">
            <h3 className="text-sm font-bold text-slate-900">
              Explainable Risk Waterfall ({assessment.inherent} → {assessment.residual})
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Formula: <code className="text-[11px]">R = I × (1 − 0.70 × E)</code>. Controls never reduce more than 70% of inherent risk.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-2.5 py-2 font-semibold">Control</th>
                    <th className="px-2.5 py-2 font-semibold">Wt</th>
                    <th className="px-2.5 py-2 font-semibold">Grade</th>
                    <th className="px-2.5 py-2 font-semibold">Pts</th>
                    <th className="px-2.5 py-2 font-semibold">Risk Reduced</th>
                    <th className="px-2.5 py-2 font-semibold">Quoted Evidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {assessment.snapshot.waterfall.map((row) => {
                    const f = findings.find((x) => x.questionId === row.questionId && x.status === 'accepted');
                    return (
                      <tr key={row.questionId}>
                        <td className="px-2.5 py-2 font-medium text-slate-900">
                          <span className="font-mono text-teal-800">{row.questionId}</span> {row.title}
                        </td>
                        <td className="px-2.5 py-2 font-mono tabular-nums">{row.weight}</td>
                        <td className="px-2.5 py-2">
                          <GradePill grade={row.grade} />
                        </td>
                        <td className="px-2.5 py-2 font-mono tabular-nums">
                          {row.applicable ? row.weightedPoints : '—'}
                        </td>
                        <td className="px-2.5 py-2 font-mono tabular-nums text-teal-800">
                          −{row.riskReductionPoints}
                        </td>
                        <td className="max-w-xs px-2.5 py-2 text-[11px] text-slate-600">
                          {f?.quote ? `"${f.quote}"` : row.applicable ? 'Statement only' : 'Excluded'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900">Six Hard Gates</h3>
              <div className="mt-3 space-y-2 text-xs">
                {(Object.keys(GATE_META) as Array<keyof typeof GATE_META>).map((gId) => {
                  const open = assessment.gates.includes(gId);
                  return (
                    <div
                      key={gId}
                      className={`rounded border p-2.5 ${
                        open ? 'border-red-300 bg-red-50 text-red-950' : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span>
                          {gId} · {GATE_META[gId].name}
                        </span>
                        <span className="font-mono text-[11px]">{open ? 'BLOCKING' : 'PASS'}</span>
                      </div>
                      <p className="mt-0.5 text-[11px]">{GATE_META[gId].rule}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-5">
              <h3 className="text-sm font-bold text-teal-950">What would change this decision?</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-teal-900">
                {assessment.snapshot.remediation.summary}
              </p>
              {assessment.snapshot.remediation.stepsToClearGates.length > 0 && (
                <ul className="mt-2.5 space-y-1.5 text-xs text-teal-950">
                  {assessment.snapshot.remediation.stepsToClearGates.map((s) => (
                    <li key={s.questionId} className="rounded border border-teal-200 bg-white p-2">
                      <span className="font-mono font-bold">
                        {s.questionId}: {s.fromGrade} → {s.toGrade}
                      </span>{' '}
                      <span className="text-slate-600">(clears {s.clearsGates.join(', ')})</span>
                      <div className="mt-0.5 text-[11px] text-slate-700">{s.reason}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'decision' && assessment && decision && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                One-Page Decision Brief · {decision.id}
              </p>
              <h3 className="mt-0.5 text-xl font-bold text-slate-900">
                {vendor.name} — Outcome: {decision.outcome}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <RecommendationBadge recommendation={assessment.recommendation} />
              <span className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs tabular-nums">
                Approvers required: {assessment.approversRequired}
              </span>
            </div>
          </div>

          {/* 3 Quoted Reasons + Challenger */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded border border-slate-200 bg-slate-50 p-4">
              <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Key Quoted Evidence (Top 3)
              </h4>
              <ul className="mt-2.5 space-y-2 text-xs text-slate-800">
                {findings
                  .filter((f) => f.status === 'accepted')
                  .slice(0, 3)
                  .map((f) => (
                    <li key={f.id} className="rounded border border-slate-200 bg-white p-2.5">
                      <span className="font-mono font-bold text-teal-800">
                        {f.questionId} ({f.acceptedGrade})
                      </span>
                      : &ldquo;{f.quote}&rdquo;
                    </li>
                  ))}
              </ul>
            </div>

            <div className="rounded border border-amber-200 bg-amber-50/70 p-4">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-900">
                <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                Challenger Counter-Case (Read before signing)
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-amber-950">{challengerText}</p>
              {clauses.some((c) => c.status === 'Weak') && (
                <div className="mt-3 rounded border border-amber-300 bg-white p-2.5 text-xs text-slate-800">
                  <span className="font-semibold">Proposed Approval Condition:</span> Cap annual price rise at 5% (replacing draft §11.3 12% uplift).
                </div>
              )}
            </div>
          </div>

          {/* Dual Signature Slots: Evidence & People */}
          <div className="grid gap-4 md:grid-cols-2">
            <div
              className={`rounded-md border p-4 ${
                decision.evidenceSigned
                  ? 'border-emerald-300 bg-emerald-50/60'
                  : 'border-red-300 bg-red-50/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Slot 1 · Evidence Signature
                </span>
                {decision.evidenceSigned ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> SIGNED BY ENGINE
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-red-900">
                    <Lock className="h-4 w-4" aria-hidden="true" /> BLOCKED
                  </span>
                )}
              </div>
              <p className="mt-2 text-xs text-slate-800">
                {decision.evidenceSigned
                  ? `All 6 hard gates cleared and coverage (${assessment.coverage}%) meets the ${assessment.snapshot.minCoverageRequired}% threshold.`
                  : `Cannot sign: gates (${assessment.gates.join(', ') || 'none'}) or coverage (${assessment.coverage}% < ${assessment.snapshot.minCoverageRequired}%) unresolved.`}
              </p>
            </div>

            <div className="rounded-md border border-slate-300 bg-slate-50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Slot 2 · People Countersignature ({peopleSigs.length}/{assessment.approversRequired})
                </span>
                <span className="text-xs font-medium text-slate-600">
                  Acting as: <strong>{PERSONA_META[persona].label}</strong>
                </span>
              </div>
              {peopleSigs.length > 0 && (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {peopleSigs.map((s) => (
                    <li key={s.id} className="rounded border border-emerald-200 bg-white p-2 text-emerald-950">
                      <span className="font-semibold">{PERSONA_META[s.signerPersona].label}</span> ({s.signerName}): &ldquo;{s.reason}&rdquo;
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-3 space-y-2">
                <label className="block text-[11px] font-medium text-slate-700">
                  Approval / Rejection Reason (required)
                </label>
                <input
                  type="text"
                  value={approveReason}
                  onChange={(e) => setApproveReason(e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onAction(
                        `/api/vendors/${vendor.id}/decision`,
                        { action: 'approve', reason: approveReason },
                        `Signed approval as ${PERSONA_META[persona].label}.`
                      )
                    }
                    className="rounded bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                  >
                    Approve &amp; Sign as {PERSONA_META[persona].shortLabel}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onAction(
                        `/api/vendors/${vendor.id}/decision`,
                        { action: 'reject', reason: approveReason || 'Rejected due to open risk gates.' },
                        `Recorded rejection as ${PERSONA_META[persona].label}.`
                      )
                    }
                    className="rounded border border-red-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-red-900 hover:bg-red-50 disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-[11px] text-slate-500">Quick persona switch:</span>
                  {(['requester', 'risk_approver', 'procurement_approver'] as Persona[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onSwitchPersona(p)}
                      className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                    >
                      {PERSONA_META[p].shortLabel}
                    </button>
                  ))}
                  {decision.outcome === 'APPROVED' && (
                    <Link
                      href="/audit"
                      className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-teal-800 underline"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Verify receipt in /audit
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'agents' && (
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Persisted 7-Agent Orchestrator Trace
              </h3>
              <p className="text-xs text-slate-600">
                State-machine pipeline with schema validation, 12-call limit, exact quote verification, and automatic Rules-mode fallback.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onAction(`/api/vendors/${vendor.id}/agents`, { triggerType: 'manual_run' }, 'Orchestrator completed.')
              }
              className="inline-flex items-center gap-1.5 rounded bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Run Orchestrator
            </button>
          </div>

          {latestRun ? (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center gap-3 rounded border border-slate-200 bg-slate-50 p-3 text-xs">
                <span className="font-mono font-bold">{latestRun.id}</span>
                <ModeBadge mode={latestRun.mode} />
                <span>Calls: {latestRun.modelCalls}/12</span>
                <span>Tokens: {latestRun.totalTokens}</span>
                <span>Duration: {latestRun.durationMs} ms</span>
                <span>Memories used: {latestRun.memoriesUsed.join(', ') || 'none'}</span>
              </div>
              <div className="space-y-2">
                {latestSteps.map((s) => (
                  <div key={s.id} className="rounded border border-slate-200 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-slate-500">#{s.stepOrder}</span>
                        <span className="font-bold text-slate-900">{s.agentName} Agent</span>
                        <ModeBadge mode={s.mode} />
                      </div>
                      <div className="font-mono text-[11px] text-slate-600 tabular-nums">
                        quotes verified: {s.quotesVerified} · dropped: {s.unsupportedDropped} · {s.durationMs}ms
                      </div>
                    </div>
                    <pre className="mt-2 whitespace-pre-wrap rounded bg-slate-50 p-2 font-mono text-[11px] text-slate-800">
                      {JSON.stringify(s.output, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-600">No orchestrator runs recorded for {vendor.name} yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
