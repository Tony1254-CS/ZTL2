import { NextResponse } from 'next/server';
import {
  DEFAULT_POLICY,
  addDaysIso,
  calculateRiskAssessment,
  computeBlastRadius,
  computePortfolioAnalytics,
  computeRenewalDetails,
  computeSourcingComparison,
  parseGradesString,
  parseRatingsString,
} from '@/lib/engine';
import { FOURTH_PARTIES, SEED_VENDOR_SPECS, parseSpecRatingsAndGrades } from '@/lib/seed-data';
import { runEightCaseAiEvaluation } from '@/lib/ai-orchestrator';

export const preferredRegion = 'sin1';

export async function POST() {
  const expected: Record<string, { I: number; R: number; coverage: number; rec: string; gates: string[] }> = {
    V01: { I: 81.3, R: 54.2, coverage: 44, rec: 'BLOCKED', gates: ['G1', 'G2', 'G3', 'G5'] },
    V02: { I: 72.5, R: 30.4, coverage: 100, rec: 'APPROVE', gates: [] },
    V03: { I: 68.8, R: 36, coverage: 70, rec: 'BLOCKED', gates: ['G1'] },
    V04: { I: 72.5, R: 27, coverage: 100, rec: 'APPROVE', gates: [] },
    V05: { I: 75, R: 39.7, coverage: 70, rec: 'BLOCKED', gates: ['G6'] },
    V06: { I: 75, R: 29.4, coverage: 92.7, rec: 'BLOCKED', gates: ['G4'] },
    V07: { I: 43.8, R: 18.4, coverage: 100, rec: 'APPROVE', gates: [] },
    V08: { I: 42.5, R: 27.4, coverage: 33.3, rec: 'MORE EVIDENCE', gates: [] },
    V09: { I: 68.8, R: 27, coverage: 100, rec: 'APPROVE', gates: [] },
    V10: { I: 36.3, R: 18.7, coverage: 73.2, rec: 'APPROVE', gates: [] },
    V11: { I: 17.5, R: 10.2, coverage: 48.8, rec: 'APPROVE', gates: [] },
    V12: { I: 81.3, R: 43.5, coverage: 60, rec: 'CONDITIONAL', gates: [] },
    V13: { I: 81.3, R: 33.2, coverage: 100, rec: 'APPROVE', gates: [] },
    V14: { I: 81.3, R: 44.4, coverage: 56, rec: 'MORE EVIDENCE', gates: [] },
  };

  const goldenVendors = SEED_VENDOR_SPECS.map((spec) => {
    const { ratings, grades } = parseSpecRatingsAndGrades(spec);
    const out = calculateRiskAssessment(ratings, grades, spec.annualSpendUsd, DEFAULT_POLICY);
    const exp = expected[spec.id];
    const pass =
      out.inherent === exp.I &&
      out.residual === exp.R &&
      out.coverage === exp.coverage &&
      out.recommendation === exp.rec &&
      JSON.stringify(out.gatesTriggered) === JSON.stringify(exp.gates);
    return {
      id: spec.id,
      name: spec.name,
      actual: `${out.inherent}/${out.residual}/${out.coverage}/${out.recommendation}${out.gatesTriggered.length ? ' ' + out.gatesTriggered.join(' ') : ''}`,
      expected: `${exp.I}/${exp.R}/${exp.coverage}/${exp.rec}${exp.gates.length ? ' ' + exp.gates.join(' ') : ''}`,
      pass,
    };
  });

  const v01AfterD5 = calculateRiskAssessment(
    parseRatingsString('433333'),
    parseGradesString('ADDDDDDDDDDD'),
    96000
  );
  const v09Plus30 = calculateRiskAssessment(
    parseRatingsString('332422'),
    parseGradesString('EAADDDDDDDAD'),
    155000
  );
  const analytics = computePortfolioAnalytics(SEED_VENDOR_SPECS.filter((s) => s.isContracted));
  const blast = computeBlastRadius('V06', [
    ...SEED_VENDOR_SPECS.map((v) => ({
      id: v.id,
      name: v.name,
      isContracted: v.isContracted,
      annualSpendUsd: v.annualSpendUsd,
      hasExitPlan: parseGradesString(v.gradesCode).Q12 === 'D' || parseGradesString(v.gradesCode).Q12 === 'A',
      dependsOn: v.dependsOn.map((d) => (d === 'NG' ? 'V06' : d)),
    })),
    ...FOURTH_PARTIES.filter((fp) => fp.vendorRef === null).map((fp) => ({
      id: fp.id,
      name: fp.name,
      isContracted: false,
      annualSpendUsd: 0,
      hasExitPlan: fp.hasExitPlan,
      dependsOn: fp.dependsOn.map((d) => (d === 'NG' ? 'V06' : d)),
    })),
  ]);

  const hireRen = computeRenewalDetails('2026-12-26', '2027-01-20', 30, 75000, 10);
  const sourcingBefore = computeSourcingComparison([
    { vendorId: 'V01', vendorName: 'ScribeWell AI', threeYearCostUsd: 288000, fitScore: 86, residual: 54.2, recommendation: 'BLOCKED' },
    { vendorId: 'V13', vendorName: 'NoteHarbor', threeYearCostUsd: 372000, fitScore: 90, residual: 33.2, recommendation: 'APPROVE' },
    { vendorId: 'V14', vendorName: 'MinuteMint', threeYearCostUsd: 318000, fitScore: 78, residual: 44.4, recommendation: 'MORE EVIDENCE' },
  ]);
  const sourcingAfter = computeSourcingComparison([
    { vendorId: 'V01', vendorName: 'ScribeWell AI', threeYearCostUsd: 288000, fitScore: 86, residual: 34.4, recommendation: 'APPROVE' },
    { vendorId: 'V13', vendorName: 'NoteHarbor', threeYearCostUsd: 372000, fitScore: 90, residual: 33.2, recommendation: 'APPROVE' },
    { vendorId: 'V14', vendorName: 'MinuteMint', threeYearCostUsd: 318000, fitScore: 78, residual: 44.4, recommendation: 'MORE EVIDENCE' },
  ]);

  const policyPreview = SEED_VENDOR_SPECS.map((s) => {
    const { ratings, grades } = parseSpecRatingsAndGrades(s);
    const b = calculateRiskAssessment(ratings, grades, s.annualSpendUsd, DEFAULT_POLICY);
    const a = calculateRiskAssessment(ratings, grades, s.annualSpendUsd, { ...DEFAULT_POLICY, controlCap: 0.6 });
    return { id: s.id, tierChanged: b.tier !== a.tier, recChanged: b.recommendation !== a.recommendation };
  });

  const milestones = [
    { name: 'V01 after D5 (R 34.4, coverage 100, APPROVE, 2 approvers)', pass: v01AfterD5.residual === 34.4 && v01AfterD5.coverage === 100 && v01AfterD5.recommendation === 'APPROVE' && v01AfterD5.approversRequired === 2 },
    { name: 'ShieldPoint +30d (2027-01-25) Q1 A->E, R 29.9, BLOCKED G1', pass: addDaysIso('2026-12-26', 30) === '2027-01-25' && v09Plus30.residual === 29.9 && v09Plus30.recommendation === 'BLOCKED' && v09Plus30.gatesTriggered[0] === 'G1' },
    { name: 'HireLens notice 2026-12-21 (-5d), next-year $82.5k', pass: hireRen.noticeDeadline === '2026-12-21' && hireRen.daysUntilNotice === -5 && hireRen.nextYearCostUsd === 82500 },
    { name: 'Analytics ($2,180k / 11 vendors / HHI 1,574 / Top3 59.2%)', pass: analytics.totalContractedUsd === 2180000 && analytics.contractedCount === 11 && analytics.hhi === 1574 && analytics.topThreeSharePct === 59.2 },
    { name: 'Northgate Blast Radius (7 direct 78.8%, 8 total 82.2%)', pass: blast.directAffectedIds.length === 7 && blast.directSpendPct === 78.8 && blast.allAffectedIds.length === 8 && blast.totalSpendPct === 82.2 },
    { name: 'Sourcing before D5 (NoteHarbor 88.2) & after D5 (ScribeWell 86.5 / NoteHarbor 79.2)', pass: sourcingBefore[0].compositeScore === 88.2 && sourcingAfter[0].compositeScore === 86.5 && sourcingAfter[1].compositeScore === 79.2 },
    { name: 'Policy Lab cap 0.70 -> 0.60 (1 rec change, 5 tier changes)', pass: policyPreview.filter((p) => p.recChanged).length === 1 && policyPreview.filter((p) => p.tierChanged).length === 5 },
  ];

  const aiEval = runEightCaseAiEvaluation('2026-12-26');

  return NextResponse.json({
    ok: true,
    goldenVendors,
    milestones,
    aiEval,
    allGoldenPassed: goldenVendors.every((g) => g.pass) && milestones.every((m) => m.pass),
  });
}
