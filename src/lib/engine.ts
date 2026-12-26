export type Grade = 'A' | 'D' | 'E' | 'S' | 'P' | 'N' | 'X' | '-';

export type QuestionId =
  | 'Q1'
  | 'Q2'
  | 'Q3'
  | 'Q4'
  | 'Q5'
  | 'Q6'
  | 'Q7'
  | 'Q8'
  | 'Q9'
  | 'Q10'
  | 'Q11'
  | 'Q12';

export type GateId = 'G1' | 'G2' | 'G3' | 'G4' | 'G5' | 'G6';

export type Recommendation = 'BLOCKED' | 'MORE EVIDENCE' | 'REJECT' | 'CONDITIONAL' | 'APPROVE';

export type RiskTier = 'Low' | 'Moderate' | 'High' | 'Critical';

export interface InherentRatings {
  dataSensitivity: number; // 0..4, weight 25
  serviceCriticality: number; // 0..4, weight 20
  aiAutonomyImpact: number; // 0..4, weight 20
  accessDepth: number; // 0..4, weight 15
  locationTransfer: number; // 0..4, weight 10
  replacementDifficulty: number; // 0..4, weight 10
}

export type ControlGrades = Record<QuestionId, Grade>;

export interface PolicyConfig {
  id: string;
  version: number;
  name: string;
  controlCap: number; // default 0.70
  inherentWeights: {
    dataSensitivity: number;
    serviceCriticality: number;
    aiAutonomyImpact: number;
    accessDepth: number;
    locationTransfer: number;
    replacementDifficulty: number;
  };
  questionWeights: Record<QuestionId, number>;
  tierThresholds: {
    lowMax: number; // < 20 Low
    moderateMax: number; // < 40 Moderate
    highMax: number; // < 60 High, >= 60 Critical
  };
  coverageMinimums: {
    highInherent: number; // I >= 60 -> 60
    moderateInherent: number; // I >= 40 -> 50
    lowInherent: number; // < 40 -> 25
  };
  twoApproverInherentMin: number; // 60
  twoApproverSpendUsd: number; // 250000
}

export const DEFAULT_POLICY: PolicyConfig = {
  id: 'pol_v1',
  version: 1,
  name: 'Meridian Delta Bank Third-Party & AI Risk Policy v1',
  controlCap: 0.7,
  inherentWeights: {
    dataSensitivity: 25,
    serviceCriticality: 20,
    aiAutonomyImpact: 20,
    accessDepth: 15,
    locationTransfer: 10,
    replacementDifficulty: 10,
  },
  questionWeights: {
    Q1: 12,
    Q2: 8,
    Q3: 8,
    Q4: 8,
    Q5: 8,
    Q6: 10,
    Q7: 8,
    Q8: 10,
    Q9: 8,
    Q10: 8,
    Q11: 6,
    Q12: 6,
  },
  tierThresholds: {
    lowMax: 20,
    moderateMax: 40,
    highMax: 60,
  },
  coverageMinimums: {
    highInherent: 60,
    moderateInherent: 50,
    lowInherent: 25,
  },
  twoApproverInherentMin: 60,
  twoApproverSpendUsd: 250000,
};

export const QUESTION_META: Array<{
  id: QuestionId;
  title: string;
  description: string;
  weight: number;
}> = [
  { id: 'Q1', title: 'Independent assurance', description: 'SOC 2 Type II, ISO/IEC 27001, or independent audit report in validity window.', weight: 12 },
  { id: 'Q2', title: 'Encryption', description: 'AES-256 at rest and TLS 1.2+ in transit with managed key controls.', weight: 8 },
  { id: 'Q3', title: 'Access control and MFA', description: 'SSO/SAML, MFA enforced for all staff, least-privilege RBAC.', weight: 8 },
  { id: 'Q4', title: 'Incident notice', description: 'Confirmed security incident notification within 24–72 hours.', weight: 8 },
  { id: 'Q5', title: 'Tested continuity', description: 'Annual disaster recovery / BCP test results with RTO/RPO evidence.', weight: 8 },
  { id: 'Q6', title: 'Data residency', description: 'Customer data stored and processed strictly in approved regions (BD/SG).', weight: 10 },
  { id: 'Q7', title: 'Retention and deletion', description: 'Documented retention schedule and certified deletion on termination.', weight: 8 },
  { id: 'Q8', title: 'No training on customer data', description: 'Contractual and technical prohibition on model training/improvement using customer data.', weight: 10 },
  { id: 'Q9', title: 'AI evaluation, bias testing & oversight', description: 'Pre-release evals, bias/drift testing, and human-in-the-loop override.', weight: 8 },
  { id: 'Q10', title: 'Subprocessor disclosure', description: 'Complete, current subprocessor register with notice before changes.', weight: 8 },
  { id: 'Q11', title: 'Vulnerability testing', description: 'Annual independent penetration test and continuous vulnerability remediation.', weight: 6 },
  { id: 'Q12', title: 'Exit plan', description: 'Documented transition assistance, data export format, and exit SLA.', weight: 6 },
];

export const GATE_META: Record<GateId, { name: string; rule: string }> = {
  G1: { name: 'Assurance gate', rule: 'Inherent risk >= 60 and Q1 independent assurance is not A.' },
  G2: { name: 'Residency gate', rule: 'Data sensitivity rating >= 3 and Q6 data residency is N or X.' },
  G3: { name: 'Training use gate', rule: 'Q8 no-training control is N or X.' },
  G4: { name: 'Exit gate', rule: 'Service criticality rating is 4 and Q12 exit plan is N or X.' },
  G5: { name: 'Contradiction gate', rule: 'Any control question Q1–Q12 has contradicted grade X.' },
  G6: { name: 'AI oversight gate', rule: 'AI autonomy and impact rating is 4 and Q9 oversight is N or X.' },
};

export const GRADE_LABELS: Record<Grade, { label: string; value: number | null }> = {
  A: { label: 'Independently attested', value: 1.0 },
  D: { label: 'Supported by document', value: 0.8 },
  E: { label: 'Attested but expired', value: 0.5 },
  S: { label: 'Vendor statement only', value: 0.4 },
  P: { label: 'Partly met', value: 0.4 },
  N: { label: 'Not met', value: 0.0 },
  X: { label: 'Contradicted', value: 0.0 },
  '-': { label: 'Not applicable', value: null },
};

export function roundHalfUp1(x: number): number {
  return Math.floor(x * 10 + 0.5 + 1e-9) / 10;
}

export function gradeValue(grade: Grade): number | null {
  return GRADE_LABELS[grade].value;
}

export function parseRatingsString(code: string): InherentRatings {
  if (!/^[0-4]{6}$/.test(code)) {
    throw new Error(`Invalid ratings code: ${code}`);
  }
  return {
    dataSensitivity: Number(code[0]),
    serviceCriticality: Number(code[1]),
    aiAutonomyImpact: Number(code[2]),
    accessDepth: Number(code[3]),
    locationTransfer: Number(code[4]),
    replacementDifficulty: Number(code[5]),
  };
}

export function parseGradesString(code: string): ControlGrades {
  if (code.length !== 12) {
    throw new Error(`Invalid grades code length: ${code}`);
  }
  const result = {} as ControlGrades;
  for (let i = 0; i < 12; i++) {
    const ch = code[i] as Grade;
    if (!(ch in GRADE_LABELS)) {
      throw new Error(`Invalid grade character '${ch}' at index ${i}`);
    }
    const qId = `Q${i + 1}` as QuestionId;
    result[qId] = ch;
  }
  return result;
}

export interface WaterfallRow {
  questionId: QuestionId;
  title: string;
  weight: number;
  grade: Grade;
  gradeLabel: string;
  applicable: boolean;
  multiplier: number | null;
  weightedPoints: number;
  riskReductionPoints: number;
}

export interface RemediationStep {
  questionId: QuestionId;
  fromGrade: Grade;
  toGrade: Grade;
  clearsGates: GateId[];
  reason: string;
}

export interface AssessmentOutput {
  inherentRaw: number;
  inherent: number;
  effectivenessRaw: number;
  effectivenessPct: number;
  residualRaw: number;
  residual: number;
  coverageRaw: number;
  coverage: number;
  minCoverageRequired: number;
  tier: RiskTier;
  gatesTriggered: GateId[];
  recommendation: Recommendation;
  approversRequired: 1 | 2;
  waterfall: WaterfallRow[];
  remediation: {
    stepsToClearGates: RemediationStep[];
    projectedAfterGateClear: {
      inherent: number;
      residual: number;
      coverage: number;
      tier: RiskTier;
      gatesTriggered: GateId[];
      recommendation: Recommendation;
    } | null;
    summary: string;
  };
}

export function calculateRiskAssessment(
  ratings: InherentRatings,
  grades: ControlGrades,
  annualSpendUsd: number,
  policy: PolicyConfig = DEFAULT_POLICY
): AssessmentOutput {
  const w = policy.inherentWeights;
  const inherentRaw =
    (w.dataSensitivity * ratings.dataSensitivity) / 4 +
    (w.serviceCriticality * ratings.serviceCriticality) / 4 +
    (w.aiAutonomyImpact * ratings.aiAutonomyImpact) / 4 +
    (w.accessDepth * ratings.accessDepth) / 4 +
    (w.locationTransfer * ratings.locationTransfer) / 4 +
    (w.replacementDifficulty * ratings.replacementDifficulty) / 4;

  const inherent = roundHalfUp1(inherentRaw);

  let applicableWeight = 0;
  let weightedGradeSum = 0;
  let adWeight = 0;

  const waterfallBase: Array<{
    questionId: QuestionId;
    title: string;
    weight: number;
    grade: Grade;
    gradeLabel: string;
    applicable: boolean;
    multiplier: number | null;
    weightedPoints: number;
  }> = [];

  for (const q of QUESTION_META) {
    const qWeight = policy.questionWeights[q.id];
    const grade = grades[q.id];
    const val = gradeValue(grade);
    const applicable = val !== null;
    if (applicable && val !== null) {
      applicableWeight += qWeight;
      weightedGradeSum += qWeight * val;
      if (grade === 'A' || grade === 'D') {
        adWeight += qWeight;
      }
    }
    waterfallBase.push({
      questionId: q.id,
      title: q.title,
      weight: qWeight,
      grade,
      gradeLabel: GRADE_LABELS[grade].label,
      applicable,
      multiplier: val,
      weightedPoints: applicable && val !== null ? roundHalfUp1(qWeight * val) : 0,
    });
  }

  const effectivenessRaw = applicableWeight > 0 ? weightedGradeSum / applicableWeight : 0;
  const residualRaw = inherentRaw * (1 - policy.controlCap * effectivenessRaw);
  const coverageRaw = applicableWeight > 0 ? (adWeight / applicableWeight) * 100 : 0;

  const residual = roundHalfUp1(residualRaw);
  const coverage = roundHalfUp1(coverageRaw);
  const effectivenessPct = roundHalfUp1(effectivenessRaw * 100);

  const waterfall: WaterfallRow[] = waterfallBase.map((row) => ({
    ...row,
    riskReductionPoints:
      row.applicable && row.multiplier !== null && applicableWeight > 0
        ? roundHalfUp1(inherentRaw * policy.controlCap * ((row.weight * row.multiplier) / applicableWeight))
        : 0,
  }));

  const tier: RiskTier =
    residual < policy.tierThresholds.lowMax
      ? 'Low'
      : residual < policy.tierThresholds.moderateMax
        ? 'Moderate'
        : residual < policy.tierThresholds.highMax
          ? 'High'
          : 'Critical';

  const gatesTriggered: GateId[] = [];
  if (inherent >= 60 && grades.Q1 !== 'A') {
    gatesTriggered.push('G1');
  }
  if (ratings.dataSensitivity >= 3 && (grades.Q6 === 'N' || grades.Q6 === 'X')) {
    gatesTriggered.push('G2');
  }
  if (grades.Q8 === 'N' || grades.Q8 === 'X') {
    gatesTriggered.push('G3');
  }
  if (ratings.serviceCriticality === 4 && (grades.Q12 === 'N' || grades.Q12 === 'X')) {
    gatesTriggered.push('G4');
  }
  if (Object.values(grades).some((g) => g === 'X')) {
    gatesTriggered.push('G5');
  }
  if (ratings.aiAutonomyImpact === 4 && (grades.Q9 === 'N' || grades.Q9 === 'X')) {
    gatesTriggered.push('G6');
  }

  const minCoverageRequired =
    inherent >= 60
      ? policy.coverageMinimums.highInherent
      : inherent >= 40
        ? policy.coverageMinimums.moderateInherent
        : policy.coverageMinimums.lowInherent;

  let recommendation: Recommendation;
  if (gatesTriggered.length > 0) {
    recommendation = 'BLOCKED';
  } else if (coverage < minCoverageRequired) {
    recommendation = 'MORE EVIDENCE';
  } else if (residual >= policy.tierThresholds.highMax) {
    recommendation = 'REJECT';
  } else if (residual >= policy.tierThresholds.moderateMax) {
    recommendation = 'CONDITIONAL';
  } else {
    recommendation = 'APPROVE';
  }

  const approversRequired: 1 | 2 =
    inherent >= policy.twoApproverInherentMin || annualSpendUsd >= policy.twoApproverSpendUsd ? 2 : 1;

  const remediation = computeMinimalGateRemediation(
    ratings,
    grades,
    annualSpendUsd,
    policy,
    gatesTriggered
  );

  return {
    inherentRaw,
    inherent,
    effectivenessRaw,
    effectivenessPct,
    residualRaw,
    residual,
    coverageRaw,
    coverage,
    minCoverageRequired,
    tier,
    gatesTriggered,
    recommendation,
    approversRequired,
    waterfall,
    remediation,
  };
}

function computeMinimalGateRemediation(
  ratings: InherentRatings,
  grades: ControlGrades,
  annualSpendUsd: number,
  policy: PolicyConfig,
  gatesTriggered: GateId[]
): AssessmentOutput['remediation'] {
  if (gatesTriggered.length === 0) {
    return {
      stepsToClearGates: [],
      projectedAfterGateClear: null,
      summary: 'All six hard gates currently pass.',
    };
  }

  const nextGrades: ControlGrades = { ...grades };
  const stepsMap = new Map<QuestionId, RemediationStep>();

  const addStep = (qId: QuestionId, toGrade: Grade, gate: GateId, reason: string) => {
    const existing = stepsMap.get(qId);
    if (existing) {
      if (!existing.clearsGates.includes(gate)) existing.clearsGates.push(gate);
      // A outranks D
      if (toGrade === 'A') existing.toGrade = 'A';
      existing.reason = `${existing.reason}; ${reason}`;
    } else {
      stepsMap.set(qId, {
        questionId: qId,
        fromGrade: grades[qId],
        toGrade,
        clearsGates: [gate],
        reason,
      });
    }
    nextGrades[qId] = stepsMap.get(qId)!.toGrade;
  };

  if (gatesTriggered.includes('G1')) {
    addStep(
      'Q1',
      'A',
      'G1',
      'Obtain a valid, non-expired independent assurance report (SOC 2 Type II or ISO 27001)'
    );
  }
  if (gatesTriggered.includes('G2')) {
    addStep(
      'Q6',
      'D',
      'G2',
      'Provide contractual/architectural proof restricting storage and processing to Singapore or Bangladesh'
    );
  }
  if (gatesTriggered.includes('G3')) {
    addStep(
      'Q8',
      'D',
      'G3',
      'Execute a binding contract clause prohibiting model training on customer or de-identified data'
    );
  }
  if (gatesTriggered.includes('G4')) {
    addStep(
      'Q12',
      'D',
      'G4',
      'Document and contractually commit to a tested exit and data-transition plan'
    );
  }
  if (gatesTriggered.includes('G6')) {
    addStep(
      'Q9',
      'D',
      'G6',
      'Supply AI evaluation/bias testing evidence and documented human-in-the-loop oversight'
    );
  }
  if (gatesTriggered.includes('G5')) {
    for (const q of QUESTION_META) {
      if (nextGrades[q.id] === 'X') {
        addStep(
          q.id,
          'D',
          'G5',
          `Resolve contradiction on ${q.id} (${q.title}) with aligned contract and evidence documentation`
        );
      }
    }
  }

  // Compute projected score without recursing infinitely
  const w = policy.inherentWeights;
  const inherentRaw =
    (w.dataSensitivity * ratings.dataSensitivity) / 4 +
    (w.serviceCriticality * ratings.serviceCriticality) / 4 +
    (w.aiAutonomyImpact * ratings.aiAutonomyImpact) / 4 +
    (w.accessDepth * ratings.accessDepth) / 4 +
    (w.locationTransfer * ratings.locationTransfer) / 4 +
    (w.replacementDifficulty * ratings.replacementDifficulty) / 4;
  const inherent = roundHalfUp1(inherentRaw);
  let applicableWeight = 0;
  let weightedGradeSum = 0;
  let adWeight = 0;
  for (const q of QUESTION_META) {
    const qWeight = policy.questionWeights[q.id];
    const g = nextGrades[q.id];
    const val = gradeValue(g);
    if (val !== null) {
      applicableWeight += qWeight;
      weightedGradeSum += qWeight * val;
      if (g === 'A' || g === 'D') adWeight += qWeight;
    }
  }
  const effRaw = applicableWeight > 0 ? weightedGradeSum / applicableWeight : 0;
  const projResidual = roundHalfUp1(inherentRaw * (1 - policy.controlCap * effRaw));
  const projCoverage = roundHalfUp1(applicableWeight > 0 ? (adWeight / applicableWeight) * 100 : 0);
  const projTier: RiskTier =
    projResidual < policy.tierThresholds.lowMax
      ? 'Low'
      : projResidual < policy.tierThresholds.moderateMax
        ? 'Moderate'
        : projResidual < policy.tierThresholds.highMax
          ? 'High'
          : 'Critical';
  const minCov =
    inherent >= 60
      ? policy.coverageMinimums.highInherent
      : inherent >= 40
        ? policy.coverageMinimums.moderateInherent
        : policy.coverageMinimums.lowInherent;
  const projRec: Recommendation =
    projCoverage < minCov
      ? 'MORE EVIDENCE'
      : projResidual >= policy.tierThresholds.highMax
        ? 'REJECT'
        : projResidual >= policy.tierThresholds.moderateMax
          ? 'CONDITIONAL'
          : 'APPROVE';

  const stepsToClearGates = Array.from(stepsMap.values());
  const summary = `Upgrading ${stepsToClearGates.map((s) => `${s.questionId} (${s.fromGrade} -> ${s.toGrade})`).join(', ')} clears ${gatesTriggered.join(', ')} and moves recommendation to ${projRec} (R ${projResidual}, coverage ${projCoverage}%).`;

  return {
    stepsToClearGates,
    projectedAfterGateClear: {
      inherent,
      residual: projResidual,
      coverage: projCoverage,
      tier: projTier,
      gatesTriggered: [],
      recommendation: projRec,
    },
    summary,
  };
}

// Pure UTC calendar date helpers (never use local/system clock for business logic)
export function parseIsoDateUTC(iso: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) throw new Error(`Invalid ISO date: ${iso}`);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

export function formatIsoDateUTC(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysIso(iso: string, days: number): string {
  const d = parseIsoDateUTC(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return formatIsoDateUTC(d);
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const a = parseIsoDateUTC(fromIso).getTime();
  const b = parseIsoDateUTC(toIso).getTime();
  return Math.round((b - a) / 86400000);
}

export interface RenewalComputation {
  noticeDeadline: string;
  daysUntilNotice: number;
  daysUntilRenewal: number;
  noticeMissed: boolean;
  renewed: boolean;
  nextYearCostUsd: number;
}

export function computeRenewalDetails(
  asOf: string,
  renewalDate: string,
  noticeDays: number,
  annualSpendUsd: number,
  upliftPct: number
): RenewalComputation {
  const noticeDeadline = addDaysIso(renewalDate, -noticeDays);
  const daysUntilNotice = diffDaysIso(asOf, noticeDeadline);
  const daysUntilRenewal = diffDaysIso(asOf, renewalDate);
  const nextYearCostUsd = Math.round(annualSpendUsd * (1 + upliftPct / 100));
  return {
    noticeDeadline,
    daysUntilNotice,
    daysUntilRenewal,
    noticeMissed: daysUntilNotice < 0,
    renewed: daysUntilRenewal <= 0,
    nextYearCostUsd,
  };
}

export interface PortfolioAnalyticsResult {
  contractedCount: number;
  totalContractedUsd: number;
  hhi: number;
  topThreeSharePct: number;
  topThreeVendors: Array<{ id: string; name: string; annualSpendUsd: number; sharePct: number }>;
}

export function computePortfolioAnalytics(
  contractedVendors: Array<{ id: string; name: string; annualSpendUsd: number }>
): PortfolioAnalyticsResult {
  const totalContractedUsd = contractedVendors.reduce((acc, v) => acc + v.annualSpendUsd, 0);
  if (totalContractedUsd <= 0 || contractedVendors.length === 0) {
    return {
      contractedCount: 0,
      totalContractedUsd: 0,
      hhi: 0,
      topThreeSharePct: 0,
      topThreeVendors: [],
    };
  }

  let hhiSum = 0;
  const withShares = contractedVendors
    .map((v) => {
      const sharePctRaw = (v.annualSpendUsd / totalContractedUsd) * 100;
      hhiSum += sharePctRaw * sharePctRaw;
      return {
        ...v,
        sharePct: roundHalfUp1(sharePctRaw),
      };
    })
    .sort((a, b) => b.annualSpendUsd - a.annualSpendUsd);

  const top3 = withShares.slice(0, 3);
  const top3Sum = top3.reduce((acc, v) => acc + v.annualSpendUsd, 0);
  const topThreeSharePct = roundHalfUp1((top3Sum / totalContractedUsd) * 100);

  return {
    contractedCount: contractedVendors.length,
    totalContractedUsd,
    hhi: Math.round(hhiSum),
    topThreeSharePct,
    topThreeVendors: top3,
  };
}

export interface SourcingBidInput {
  vendorId: string;
  vendorName: string;
  threeYearCostUsd: number;
  fitScore: number; // 0..100
  residual: number;
  recommendation: Recommendation;
}

export interface SourcingBidRanked extends SourcingBidInput {
  eligible: boolean;
  compositeScore: number | null;
  exclusionReason: string | null;
}

export function computeSourcingComparison(bids: SourcingBidInput[]): SourcingBidRanked[] {
  const eligibleBids = bids.filter(
    (b) => b.recommendation === 'APPROVE' || b.recommendation === 'CONDITIONAL'
  );
  const lowestEligibleCostUsd =
    eligibleBids.length > 0 ? Math.min(...eligibleBids.map((b) => b.threeYearCostUsd)) : 0;

  return bids
    .map((b) => {
      const eligible = b.recommendation === 'APPROVE' || b.recommendation === 'CONDITIONAL';
      if (!eligible || lowestEligibleCostUsd <= 0) {
        return {
          ...b,
          eligible: false,
          compositeScore: null,
          exclusionReason: `Excluded: vendor recommendation is ${b.recommendation} (only APPROVE or CONDITIONAL bids are ranked).`,
        };
      }
      const rawScore =
        40 * (lowestEligibleCostUsd / b.threeYearCostUsd) +
        35 * (b.fitScore / 100) +
        25 * (1 - b.residual / 100);
      return {
        ...b,
        eligible: true,
        compositeScore: roundHalfUp1(rawScore),
        exclusionReason: null,
      };
    })
    .sort((a, b) => {
      if (a.eligible && !b.eligible) return -1;
      if (!a.eligible && b.eligible) return 1;
      if (a.compositeScore !== null && b.compositeScore !== null) {
        return b.compositeScore - a.compositeScore;
      }
      return a.threeYearCostUsd - b.threeYearCostUsd;
    });
}

export interface BlastRadiusResult {
  targetId: string;
  directAffectedIds: string[];
  indirectAffectedIds: string[];
  allAffectedIds: string[];
  directSpendUsd: number;
  directSpendPct: number;
  totalSpendUsd: number;
  totalSpendPct: number;
  insight: string;
}

export function computeBlastRadius(
  targetId: string,
  nodes: Array<{
    id: string;
    name: string;
    isContracted: boolean;
    annualSpendUsd: number;
    hasExitPlan: boolean;
    dependsOn: string[];
  }>
): BlastRadiusResult {
  const contractedTotal = nodes
    .filter((n) => n.isContracted)
    .reduce((acc, n) => acc + n.annualSpendUsd, 0);

  const directSet = new Set<string>();
  const targetNode = nodes.find((n) => n.id === targetId);
  if (targetNode && targetNode.isContracted) {
    directSet.add(targetNode.id);
  }
  for (const n of nodes) {
    if (n.dependsOn.includes(targetId) && n.isContracted) {
      directSet.add(n.id);
    }
  }

  // BFS for all downstream dependents (contracted and fourth-party intermediates)
  const visitedAll = new Set<string>([targetId]);
  const queue = [targetId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const n of nodes) {
      if (n.dependsOn.includes(curr) && !visitedAll.has(n.id)) {
        visitedAll.add(n.id);
        queue.push(n.id);
      }
    }
  }

  const allContractedAffected = nodes.filter((n) => n.isContracted && visitedAll.has(n.id));
  const directContractedAffected = nodes.filter((n) => n.isContracted && directSet.has(n.id));
  const indirectContractedAffected = allContractedAffected.filter((n) => !directSet.has(n.id));

  const directSpendUsd = directContractedAffected.reduce((acc, n) => acc + n.annualSpendUsd, 0);
  const totalSpendUsd = allContractedAffected.reduce((acc, n) => acc + n.annualSpendUsd, 0);

  const directSpendPct = contractedTotal > 0 ? roundHalfUp1((directSpendUsd / contractedTotal) * 100) : 0;
  const totalSpendPct = contractedTotal > 0 ? roundHalfUp1((totalSpendUsd / contractedTotal) * 100) : 0;

  let insight = `${targetNode?.name ?? targetId} outage affects ${directContractedAffected.length} contracted vendors directly (${directSpendPct}% of contracted spend) and ${allContractedAffected.length} total (${totalSpendPct}%).`;
  if (targetNode && !targetNode.hasExitPlan) {
    insight += ' Critical governance finding: the most depended-on supplier has no exit plan.';
  }

  return {
    targetId,
    directAffectedIds: directContractedAffected.map((n) => n.id),
    indirectAffectedIds: indirectContractedAffected.map((n) => n.id),
    allAffectedIds: allContractedAffected.map((n) => n.id),
    directSpendUsd,
    directSpendPct,
    totalSpendUsd,
    totalSpendPct,
    insight,
  };
}

export function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function verifyExactQuote(quote: string, documentText: string): boolean {
  const q = normalizeWhitespace(quote);
  if (!q) return false;
  const d = normalizeWhitespace(documentText);
  return d.includes(q);
}

export function formatUsd(amountUsd: number): string {
  if (amountUsd >= 1000 && amountUsd % 1000 === 0) {
    return `$${(amountUsd / 1000).toLocaleString('en-US')}k`;
  }
  if (amountUsd >= 1000) {
    return `$${roundHalfUp1(amountUsd / 1000)}k`;
  }
  return `$${amountUsd.toLocaleString('en-US')}`;
}
