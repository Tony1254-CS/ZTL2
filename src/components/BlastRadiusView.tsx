'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, Network } from 'lucide-react';
import { computeBlastRadius, formatUsd, parseGradesString } from '@/lib/engine';
import { FOURTH_PARTIES } from '@/lib/seed-data';
import { WorkspaceState } from '@/lib/workspace-types';

export function BlastRadiusView({ state }: { state: WorkspaceState }) {
  const [targetId, setTargetId] = useState<string>('V06');

  const { nodes, blast } = useMemo(() => {
    const vendorNodes = state.vendors.map((v) => {
      const q12 = state.answers.find((a) => a.vendorId === v.id && a.questionId === 'Q12');
      const hasExit = q12 ? q12.grade === 'A' || q12.grade === 'D' : false;
      const deps = state.dependencies.filter((d) => d.vendorId === v.id).map((d) => d.dependsOnId);
      return {
        id: v.id,
        name: v.name,
        service: v.service,
        isContracted: v.isContracted,
        annualSpendUsd: v.annualSpendUsd,
        hasExitPlan: hasExit,
        dependsOn: deps,
      };
    });

    const fpNodes = FOURTH_PARTIES.filter((fp) => fp.vendorRef === null).map((fp) => ({
      id: fp.id,
      name: fp.name,
      service: fp.service,
      isContracted: false,
      annualSpendUsd: 0,
      hasExitPlan: fp.hasExitPlan,
      dependsOn: fp.dependsOn.map((d) => (d === 'NG' ? 'V06' : d)),
    }));

    const allNodes = [...vendorNodes, ...fpNodes];
    const result = computeBlastRadius(targetId, allNodes);
    return { nodes: allNodes, blast: result };
  }, [state, targetId]);

  const targets = [
    { id: 'V06', label: 'Northgate Cloud (V06 / NG)' },
    { id: 'AM', label: 'Atlas Model API (AM)' },
    { id: 'RS', label: 'Relay SMS (RS)' },
    { id: 'HC', label: 'Harbor CDN (HC)' },
  ];

  // Fixed deterministic positions for clean zero-overlap SVG graph
  const nodePositions: Record<string, { x: number; y: number; tier: 'infra' | 'mid' | 'vendor' }> = {
    HC: { x: 110, y: 70, tier: 'infra' },
    V06: { x: 350, y: 70, tier: 'infra' },
    RS: { x: 610, y: 70, tier: 'infra' },
    AM: { x: 460, y: 175, tier: 'mid' },
    V02: { x: 80, y: 290, tier: 'vendor' },
    V04: { x: 190, y: 290, tier: 'vendor' },
    V07: { x: 300, y: 290, tier: 'vendor' },
    V08: { x: 410, y: 290, tier: 'vendor' },
    V03: { x: 520, y: 290, tier: 'vendor' },
    V12: { x: 630, y: 290, tier: 'vendor' },
    V05: { x: 740, y: 290, tier: 'vendor' },
    V10: { x: 680, y: 175, tier: 'vendor' },
    V01: { x: 140, y: 175, tier: 'vendor' },
    V13: { x: 70, y: 175, tier: 'vendor' },
    V14: { x: 250, y: 175, tier: 'vendor' },
  };

  const directSet = new Set(blast.directAffectedIds);
  const allSet = new Set(blast.allAffectedIds);

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Network className="h-5 w-5 text-teal-700" aria-hidden="true" />
              Fourth-Party Concentration &amp; Blast Radius Simulator
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Select a foundational infrastructure or model supplier to simulate an outage across direct and transitive dependencies.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {targets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTargetId(t.id)}
                className={`rounded border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  targetId === t.id
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Simulate {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded border border-red-200 bg-red-50/70 p-3.5">
            <div className="text-xs font-medium text-red-900">Direct Contracted Impact</div>
            <div className="mt-1 font-mono text-2xl font-bold text-red-950 tabular-nums">
              {blast.directAffectedIds.length} vendors · {blast.directSpendPct}%
            </div>
            <div className="mt-0.5 text-xs text-red-800 tabular-nums">
              {formatUsd(blast.directSpendUsd)} contracted annual spend
            </div>
          </div>
          <div className="rounded border border-amber-200 bg-amber-50/70 p-3.5">
            <div className="text-xs font-medium text-amber-900">Total Blast Radius (Direct + Hidden)</div>
            <div className="mt-1 font-mono text-2xl font-bold text-amber-950 tabular-nums">
              {blast.allAffectedIds.length} vendors · {blast.totalSpendPct}%
            </div>
            <div className="mt-0.5 text-xs text-amber-800 tabular-nums">
              {formatUsd(blast.totalSpendUsd)} contracted annual spend
            </div>
          </div>
          <div className="rounded border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
              Governance Insight
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-700">{blast.insight}</p>
          </div>
        </div>

        {/* Interactive SVG Dependency Graph */}
        <div className="mt-5 overflow-x-auto rounded border border-slate-200 bg-slate-50 p-3">
          <svg
            viewBox="0 0 820 350"
            className="h-auto min-w-[640px] w-full"
            role="img"
            aria-label="Supplier and fourth-party dependency graph"
          >
            {/* Edges */}
            {nodes.flatMap((n) =>
              n.dependsOn.map((depId) => {
                const from = nodePositions[n.id];
                const to = nodePositions[depId];
                if (!from || !to) return null;
                const active = allSet.has(n.id) || n.id === targetId || depId === targetId;
                return (
                  <line
                    key={`${n.id}-${depId}`}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke={active ? '#b91c1c' : '#cbd5e1'}
                    strokeWidth={active ? 2 : 1.2}
                    strokeDasharray={n.id === 'V05' && targetId === 'V06' ? '4 3' : undefined}
                  />
                );
              })
            )}

            {/* Nodes */}
            {Object.entries(nodePositions).map(([id, pos]) => {
              const node = nodes.find((n) => n.id === id);
              if (!node) return null;
              const isTarget = id === targetId;
              const isDirect = directSet.has(id);
              const isIndirect = allSet.has(id) && !isDirect && !isTarget;

              const fill = isTarget
                ? '#991b1b'
                : isDirect
                  ? '#fef2f2'
                  : isIndirect
                    ? '#fffbeb'
                    : '#ffffff';
              const stroke = isTarget
                ? '#7f1d1d'
                : isDirect
                  ? '#dc2626'
                  : isIndirect
                    ? '#d97706'
                    : '#94a3b8';
              const textFill = isTarget ? '#ffffff' : '#0f172a';

              return (
                <g
                  key={id}
                  onClick={() => {
                    if (['V06', 'AM', 'RS', 'HC'].includes(id)) setTargetId(id);
                  }}
                  style={{ cursor: ['V06', 'AM', 'RS', 'HC'].includes(id) ? 'pointer' : 'default' }}
                >
                  <rect
                    x={pos.x - 46}
                    y={pos.y - 20}
                    width={92}
                    height={40}
                    rx={6}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isTarget ? 2.5 : 1.5}
                  />
                  <text
                    x={pos.x}
                    y={pos.y - 3}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill={textFill}
                  >
                    {id}
                  </text>
                  <text
                    x={pos.x}
                    y={pos.y + 11}
                    textAnchor="middle"
                    fontSize="9"
                    fill={isTarget ? '#fee2e2' : '#475569'}
                  >
                    {node.name.slice(0, 14)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Accessible Table Equivalent */}
        <div className="mt-5">
          <h3 className="text-sm font-bold text-slate-900">Dependency Matrix (Accessible Table Equivalent)</h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-3 py-2 font-semibold">Supplier</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Annual Spend</th>
                  <th className="px-3 py-2 font-semibold">Depends On</th>
                  <th className="px-3 py-2 font-semibold">Exit Plan (Q12)</th>
                  <th className="px-3 py-2 font-semibold">Outage Impact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {nodes.map((n) => {
                  const isTarget = n.id === targetId;
                  const isDirect = directSet.has(n.id);
                  const isIndirect = allSet.has(n.id) && !isDirect;
                  return (
                    <tr key={n.id} className={isDirect || isIndirect || isTarget ? 'bg-red-50/40' : ''}>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        <span className="font-mono text-slate-500">{n.id}</span> · {n.name}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{n.isContracted ? 'Contracted' : 'Bidder / 4th Party'}</td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-800">
                        {n.annualSpendUsd > 0 ? formatUsd(n.annualSpendUsd) : '—'}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-700">{n.dependsOn.join(', ') || '—'}</td>
                      <td className="px-3 py-2">{n.hasExitPlan ? 'Yes' : 'No'}</td>
                      <td className="px-3 py-2 font-semibold">
                        {isTarget
                          ? 'Outage Origin'
                          : isDirect
                            ? 'Direct Impact'
                            : isIndirect
                              ? 'Hidden / Transitive'
                              : 'Unaffected'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
