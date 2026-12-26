import { describe, expect, it } from 'vitest';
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
  verifyExactQuote,
} from '../src/lib/engine';
import {
  FOURTH_PARTIES,
  SEED_VENDOR_SPECS,
  buildVendorDocumentsAndFindings,
  parseSpecRatingsAndGrades,
} from '../src/lib/seed-data';

describe('Countersign Risk Engine & Golden Numbers', () => {
  const expectedTable: Record<
    string,
    { I: number; R: number; coverage: number; rec: string; gates: string[] }
  > = {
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

  it('matches every single golden vendor I, R, coverage, gates, and recommendation (Section 6)', () => {
    for (const spec of SEED_VENDOR_SPECS) {
      const { ratings, grades } = parseSpecRatingsAndGrades(spec);
      const res = calculateRiskAssessment(ratings, grades, spec.annualSpendUsd, DEFAULT_POLICY);
      const exp = expectedTable[spec.id];
      expect(res.inherent, `${spec.id} I`).toBe(exp.I);
      expect(res.residual, `${spec.id} R`).toBe(exp.R);
      expect(res.coverage, `${spec.id} coverage`).toBe(exp.coverage);
      expect(res.recommendation, `${spec.id} recommendation`).toBe(exp.rec);
      expect(res.gatesTriggered, `${spec.id} gates`).toEqual(exp.gates);
    }
  });

  it('updates V01 after D5 to ADDDDDDDDDDD -> R 34.4, coverage 100, APPROVE with 2 approvers', () => {
    const v01 = SEED_VENDOR_SPECS.find((v) => v.id === 'V01')!;
    const ratings = parseRatingsString(v01.ratingsCode);
    const gradesAfterD5 = parseGradesString('ADDDDDDDDDDD');
    const res = calculateRiskAssessment(ratings, gradesAfterD5, v01.annualSpendUsd, DEFAULT_POLICY);
    expect(res.inherent).toBe(81.3);
    expect(res.residual).toBe(34.4);
    expect(res.coverage).toBe(100);
    expect(res.gatesTriggered).toEqual([]);
    expect(res.recommendation).toBe('APPROVE');
    expect(res.approversRequired).toBe(2);
  });

  it('ensures every A, D, E, P, X grade across all 14 vendors has an exact verifiable quote', () => {
    for (const spec of SEED_VENDOR_SPECS) {
      const { documents, findings } = buildVendorDocumentsAndFindings(spec);
      const docMap = new Map(documents.map((d) => [d.id, d.content]));
      for (const f of findings) {
        const content = docMap.get(f.documentId);
        expect(content, `Missing doc ${f.documentId} for ${spec.id}`).toBeTruthy();
        expect(
          verifyExactQuote(f.quote, content!),
          `Quote mismatch for ${spec.id} ${f.questionId}: "${f.quote}"`
        ).toBe(true);
      }
    }
  });

  it('matches Renewal Radar dates and next-year costs on 2026-12-26 and after +30 days (Section 9)', () => {
    const asOf = '2026-12-26';
    const byId = new Map(SEED_VENDOR_SPECS.map((s) => [s.id, s]));

    const hire = byId.get('V05')!;
    const hireRen = computeRenewalDetails(
      asOf,
      hire.renewalDate!,
      hire.noticeDays!,
      hire.annualSpendUsd,
      hire.upliftPct!
    );
    expect(hireRen.noticeDeadline).toBe('2026-12-21');
    expect(hireRen.daysUntilNotice).toBe(-5);
    expect(hireRen.nextYearCostUsd).toBe(82500);

    const courier = byId.get('V10')!;
    expect(
      computeRenewalDetails(
        asOf,
        courier.renewalDate!,
        courier.noticeDays!,
        courier.annualSpendUsd,
        courier.upliftPct!
      ).daysUntilNotice
    ).toBe(4);

    const ledger = byId.get('V02')!;
    expect(
      computeRenewalDetails(
        asOf,
        ledger.renewalDate!,
        ledger.noticeDays!,
        ledger.annualSpendUsd,
        ledger.upliftPct!
      ).daysUntilNotice
    ).toBe(5);

    const clara = byId.get('V03')!;
    expect(
      computeRenewalDetails(
        asOf,
        clara.renewalDate!,
        clara.noticeDays!,
        clara.annualSpendUsd,
        clara.upliftPct!
      ).daysUntilNotice
    ).toBe(20);

    const metric = byId.get('V08')!;
    expect(
      computeRenewalDetails(
        asOf,
        metric.renewalDate!,
        metric.noticeDays!,
        metric.annualSpendUsd,
        metric.upliftPct!
      ).daysUntilNotice
    ).toBe(20);

    // +30 days -> 2027-01-25: ShieldPoint V09 Q1 expires 2027-01-10 -> A becomes E -> R 29.9, BLOCKED G1
    const plus30 = addDaysIso(asOf, 30);
    expect(plus30).toBe('2027-01-25');
    const v09 = byId.get('V09')!;
    const v09GradesExpired = parseGradesString('EAADDDDDDDAD');
    const v09Res = calculateRiskAssessment(
      parseRatingsString(v09.ratingsCode),
      v09GradesExpired,
      v09.annualSpendUsd
    );
    expect(v09Res.residual).toBe(29.9);
    expect(v09Res.recommendation).toBe('BLOCKED');
    expect(v09Res.gatesTriggered).toEqual(['G1']);
  });

  it('matches Sourcing Comparison scores before and after D5 (Section 9)', () => {
    const v01 = SEED_VENDOR_SPECS.find((v) => v.id === 'V01')!;
    const v13 = SEED_VENDOR_SPECS.find((v) => v.id === 'V13')!;
    const v14 = SEED_VENDOR_SPECS.find((v) => v.id === 'V14')!;

    const before = computeSourcingComparison([
      {
        vendorId: 'V01',
        vendorName: v01.name,
        threeYearCostUsd: v01.threeYearCostUsd!,
        fitScore: v01.fitScore!,
        residual: 54.2,
        recommendation: 'BLOCKED',
      },
      {
        vendorId: 'V13',
        vendorName: v13.name,
        threeYearCostUsd: v13.threeYearCostUsd!,
        fitScore: v13.fitScore!,
        residual: 33.2,
        recommendation: 'APPROVE',
      },
      {
        vendorId: 'V14',
        vendorName: v14.name,
        threeYearCostUsd: v14.threeYearCostUsd!,
        fitScore: v14.fitScore!,
        residual: 44.4,
        recommendation: 'MORE EVIDENCE',
      },
    ]);
    expect(before.find((b) => b.vendorId === 'V13')?.compositeScore).toBe(88.2);
    expect(before.find((b) => b.vendorId === 'V01')?.eligible).toBe(false);
    expect(before.find((b) => b.vendorId === 'V14')?.eligible).toBe(false);

    const after = computeSourcingComparison([
      {
        vendorId: 'V01',
        vendorName: v01.name,
        threeYearCostUsd: v01.threeYearCostUsd!,
        fitScore: v01.fitScore!,
        residual: 34.4,
        recommendation: 'APPROVE',
      },
      {
        vendorId: 'V13',
        vendorName: v13.name,
        threeYearCostUsd: v13.threeYearCostUsd!,
        fitScore: v13.fitScore!,
        residual: 33.2,
        recommendation: 'APPROVE',
      },
      {
        vendorId: 'V14',
        vendorName: v14.name,
        threeYearCostUsd: v14.threeYearCostUsd!,
        fitScore: v14.fitScore!,
        residual: 44.4,
        recommendation: 'MORE EVIDENCE',
      },
    ]);
    expect(after.find((b) => b.vendorId === 'V01')?.compositeScore).toBe(86.5);
    expect(after.find((b) => b.vendorId === 'V13')?.compositeScore).toBe(79.2);
    expect(after.find((b) => b.vendorId === 'V14')?.eligible).toBe(false);
  });

  it('matches Supplier Analytics ($2,180k, HHI 1,574, top 3 59.2%) and Blast Radius (78.8% / 82.2%)', () => {
    const contracted = SEED_VENDOR_SPECS.filter((v) => v.isContracted);
    const analytics = computePortfolioAnalytics(contracted);
    expect(analytics.contractedCount).toBe(11);
    expect(analytics.totalContractedUsd).toBe(2180000);
    expect(analytics.hhi).toBe(1574);
    expect(analytics.topThreeSharePct).toBe(59.2);

    const nodes = [
      ...SEED_VENDOR_SPECS.map((v) => ({
        id: v.id,
        name: v.name,
        isContracted: v.isContracted,
        annualSpendUsd: v.annualSpendUsd,
        hasExitPlan: parseGradesString(v.gradesCode).Q12 === 'D' || parseGradesString(v.gradesCode).Q12 === 'A',
        dependsOn: v.dependsOn.map((dep) => (dep === 'NG' ? 'V06' : dep)),
      })),
      ...FOURTH_PARTIES.filter((fp) => fp.vendorRef === null).map((fp) => ({
        id: fp.id,
        name: fp.name,
        isContracted: false,
        annualSpendUsd: 0,
        hasExitPlan: fp.hasExitPlan,
        dependsOn: fp.dependsOn.map((dep) => (dep === 'NG' ? 'V06' : dep)),
      })),
    ];

    const blast = computeBlastRadius('V06', nodes);
    expect(blast.directAffectedIds.length).toBe(7);
    expect(blast.directSpendPct).toBe(78.8);
    expect(blast.allAffectedIds.length).toBe(8);
    expect(blast.totalSpendPct).toBe(82.2);
    expect(blast.insight).toContain('no exit plan');
  });

  it('matches Policy Lab cap 0.70 -> 0.60 preview (1 rec change NoteHarbor, 5 tier changes)', () => {
    const newPolicy = { ...DEFAULT_POLICY, controlCap: 0.6 };
    const recChanges: string[] = [];
    const tierChanges: string[] = [];
    for (const spec of SEED_VENDOR_SPECS) {
      const { ratings, grades } = parseSpecRatingsAndGrades(spec);
      const before = calculateRiskAssessment(ratings, grades, spec.annualSpendUsd, DEFAULT_POLICY);
      const after = calculateRiskAssessment(ratings, grades, spec.annualSpendUsd, newPolicy);
      if (before.recommendation !== after.recommendation) {
        recChanges.push(`${spec.id}:${before.recommendation}->${after.recommendation}`);
      }
      if (before.tier !== after.tier) {
        tierChanges.push(`${spec.id}:${before.tier}->${after.tier}`);
      }
    }
    expect(recChanges).toEqual(['V13:APPROVE->CONDITIONAL']);
    expect(tierChanges.map((t) => t.split(':')[0])).toEqual(['V03', 'V05', 'V07', 'V10', 'V13']);
  });
});
