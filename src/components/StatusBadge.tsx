import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  FileWarning,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Grade, Recommendation, RiskTier } from '@/lib/engine';

export function RecommendationBadge({ recommendation }: { recommendation: Recommendation | string }) {
  const styles: Record<string, { cls: string; Icon: typeof CheckCircle2 }> = {
    APPROVE: {
      cls: 'bg-emerald-50 text-emerald-900 border-emerald-200',
      Icon: CheckCircle2,
    },
    CONDITIONAL: {
      cls: 'bg-amber-50 text-amber-900 border-amber-200',
      Icon: AlertTriangle,
    },
    'MORE EVIDENCE': {
      cls: 'bg-sky-50 text-sky-900 border-sky-200',
      Icon: FileWarning,
    },
    BLOCKED: {
      cls: 'bg-red-50 text-red-900 border-red-200',
      Icon: ShieldAlert,
    },
    REJECT: {
      cls: 'bg-rose-100 text-rose-950 border-rose-300',
      Icon: XCircle,
    },
  };
  const cfg = styles[recommendation] ?? styles['MORE EVIDENCE'];
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-semibold tracking-tight whitespace-nowrap ${cfg.cls}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{recommendation}</span>
    </span>
  );
}

export function TierBadge({ tier }: { tier: RiskTier | string }) {
  const map: Record<string, string> = {
    Low: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    Moderate: 'bg-slate-100 text-slate-800 border-slate-300',
    High: 'bg-amber-50 text-amber-900 border-amber-200',
    Critical: 'bg-red-50 text-red-900 border-red-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${map[tier] ?? map.Moderate}`}
    >
      <span>{tier}</span>
    </span>
  );
}

export function GradePill({ grade }: { grade: Grade | string }) {
  const map: Record<string, string> = {
    A: 'bg-emerald-50 text-emerald-900 border-emerald-300',
    D: 'bg-teal-50 text-teal-900 border-teal-300',
    E: 'bg-amber-50 text-amber-900 border-amber-300',
    S: 'bg-slate-100 text-slate-800 border-slate-300',
    P: 'bg-amber-50 text-amber-900 border-amber-300',
    N: 'bg-red-50 text-red-900 border-red-300',
    X: 'bg-red-100 text-red-950 border-red-400',
    '-': 'bg-slate-50 text-slate-500 border-slate-200',
  };
  return (
    <span
      className={`inline-flex min-w-[1.75rem] items-center justify-center rounded border px-1.5 py-0.5 font-mono text-xs font-semibold ${map[grade] ?? map['-']}`}
    >
      {grade}
    </span>
  );
}

export function ModeBadge({ mode }: { mode: 'Live AI' | 'Rules mode' | string }) {
  const isLive = mode === 'Live AI';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
        isLive
          ? 'border-teal-300 bg-teal-50 text-teal-900'
          : 'border-slate-300 bg-slate-100 text-slate-800'
      }`}
    >
      {isLive ? (
        <Cpu className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{mode}</span>
    </span>
  );
}

export function ClauseStatusBadge({ status }: { status: 'Present' | 'Weak' | 'Missing' | 'Conflict' | string }) {
  const map: Record<string, { cls: string; Icon: typeof CheckCircle2 }> = {
    Present: { cls: 'bg-emerald-50 text-emerald-900 border-emerald-200', Icon: CheckCircle2 },
    Weak: { cls: 'bg-amber-50 text-amber-900 border-amber-200', Icon: Clock },
    Missing: { cls: 'bg-slate-100 text-slate-800 border-slate-300', Icon: FileWarning },
    Conflict: { cls: 'bg-red-50 text-red-900 border-red-200', Icon: ShieldAlert },
  };
  const cfg = map[status] ?? map.Missing;
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${cfg.cls}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
