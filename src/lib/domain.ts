import {
  ControlGrades,
  DEFAULT_POLICY,
  Grade,
  PolicyConfig,
  QUESTION_META,
  QuestionId,
  addDaysIso,
  calculateRiskAssessment,
  computeRenewalDetails,
  parseGradesString,
  parseRatingsString,
} from './engine';
import {
  AuditChainEvent,
  canonicalJson,
  computeAuditEventHash,
  hasPermission,
  sha256Hex,
} from './governance';
import {
  detectAndQuarantineInjections,
  detectContradictionsRulesMode,
  extractFindingsRulesMode,
} from './rules-analyzer';
import {
  AUTOMATION_RULES_SEED,
  DataClassification,
  PERSONA_META,
  Persona,
  SEED_VENDOR_SPECS,
  V01_CLAUSE_PLAYBOOK,
  V01_DOCUMENTS,
  buildVendorDocumentsAndFindings,
} from './seed-data';
import {
  AssessmentRecord,
  ChunkRecord,
  ClauseRecord,
  DecisionRecord,
  DocumentRecord,
  FindingRecord,
  WorkspaceState,
} from './workspace-types';

export function chunkDocumentByHeading(doc: {
  id: string;
  vendorId: string;
  classification: DataClassification;
  validFrom: string | null;
  validTo: string | null;
  content: string;
}): ChunkRecord[] {
  const sections = doc.content.split(/\n(?=##?\s)/);
  return sections
    .map((sec, idx) => {
      const trimmed = sec.trim();
      if (!trimmed) return null;
      const firstLine = trimmed.split('\n')[0].replace(/^#+\s*/, '').trim();
      return {
        id: `CHK-${doc.id}-${idx + 1}`,
        documentId: doc.id,
        vendorId: doc.vendorId,
        sectionTitle: firstLine || `Section ${idx + 1}`,
        content: trimmed,
        classification: doc.classification,
        validFrom: doc.validFrom,
        validTo: doc.validTo,
        sha256: sha256Hex(trimmed),
      };
    })
    .filter((x): x is ChunkRecord => x !== null);
}

export function appendAuditEvent(
  state: WorkspaceState,
  params: {
    eventType: string;
    actorPersona: Persona | 'system';
    entityType: string;
    entityId: string;
    payload: Record<string, unknown>;
    timestampIso?: string;
  }
): AuditChainEvent {
  const last = state.auditEvents[state.auditEvents.length - 1];
  const seq = last ? last.seq + 1 : 1;
  const previousHash = last ? last.eventHash : 'GENESIS';
  const createdAt = params.timestampIso ?? new Date().toISOString();
  const canonicalObj = {
    seq,
    eventType: params.eventType,
    actorPersona: params.actorPersona,
    entityType: params.entityType,
    entityId: params.entityId,
    asOf: state.workspace.asOf,
    payload: params.payload,
  };
  const canonicalText = canonicalJson(canonicalObj);
  const eventHash = computeAuditEventHash(previousHash, canonicalText);
  const ev: AuditChainEvent = {
    id: `AUD-${String(seq).padStart(4, '0')}`,
    seq,
    eventType: params.eventType,
    actorPersona: params.actorPersona,
    entityType: params.entityType,
    entityId: params.entityId,
    createdAt,
    canonicalText,
    previousHash,
    eventHash,
  };
  state.auditEvents.push(ev);
  return ev;
}

export function getActivePolicy(state: WorkspaceState): PolicyConfig {
  const found = state.policyVersions.find((p) => p.id === state.workspace.activePolicyId);
  return found?.config ?? DEFAULT_POLICY;
}

export function getVendorGrades(state: WorkspaceState, vendorId: string): ControlGrades {
  const answers = state.answers.filter((a) => a.vendorId === vendorId);
  const grades = {} as ControlGrades;
  for (const q of QUESTION_META) {
    const a = answers.find((x) => x.questionId === q.id);
    grades[q.id] = a ? a.grade : 'N';
  }
  return grades;
}

export function getLatestAssessment(state: WorkspaceState, vendorId: string): AssessmentRecord | undefined {
  const list = state.assessments.filter((a) => a.vendorId === vendorId);
  return list.sort((a, b) => b.version - a.version)[0];
}

export function getLatestDecision(state: WorkspaceState, vendorId: string): DecisionRecord | undefined {
  const list = state.decisions.filter((d) => d.vendorId === vendorId);
  return list.sort((a, b) => b.version - a.version)[0];
}

export function recomputeVendorAssessment(
  state: WorkspaceState,
  vendorId: string,
  actor: Persona | 'system',
  reason: string
): AssessmentRecord {
  const vendor = state.vendors.find((v) => v.id === vendorId);
  if (!vendor) throw new Error(`Vendor ${vendorId} not found`);
  const policy = getActivePolicy(state);
  const grades = getVendorGrades(state, vendorId);
  const output = calculateRiskAssessment(vendor.ratings, grades, vendor.annualSpendUsd, policy);
  const docHashes = state.documents
    .filter((d) => d.vendorId === vendorId)
    .map((d) => d.sha256)
    .sort()
    .join(':');
  const evidenceHash = sha256Hex(`${docHashes}|${canonicalJson(grades)}|${policy.id}`);
  const prev = getLatestAssessment(state, vendorId);
  const version = prev ? prev.version + 1 : 1;

  const assessment: AssessmentRecord = {
    id: `ASM-${vendorId}-v${version}`,
    vendorId,
    version,
    policyVersionId: policy.id,
    evidenceHash,
    inherent: output.inherent,
    effectiveness: output.effectivenessPct,
    residual: output.residual,
    coverage: output.coverage,
    tier: output.tier,
    gates: output.gatesTriggered,
    recommendation: output.recommendation,
    approversRequired: output.approversRequired,
    snapshot: output,
    createdAt: new Date().toISOString(),
  };
  state.assessments.push(assessment);

  // Create new decision version if vendor is in decision flow or decision state changed
  const prevDec = getLatestDecision(state, vendorId);
  const decVersion = prevDec ? prevDec.version + 1 : 1;
  const evidenceSigned =
    output.gatesTriggered.length === 0 && output.coverage >= output.minCoverageRequired;
  const nextOutcome: DecisionRecord['outcome'] =
    output.gatesTriggered.length > 0
      ? 'BLOCKED'
      : output.recommendation === 'MORE EVIDENCE'
        ? 'NEEDS_EVIDENCE'
        : 'PENDING';

  const newDec: DecisionRecord = {
    id: `DEC-${vendorId}-v${decVersion}`,
    vendorId,
    assessmentId: assessment.id,
    version: decVersion,
    outcome: nextOutcome,
    evidenceSigned,
    evidenceSignedAt: evidenceSigned ? new Date().toISOString() : null,
    recommendation: output.recommendation,
    snapshot: {
      inherent: output.inherent,
      residual: output.residual,
      coverage: output.coverage,
      gates: output.gatesTriggered,
      reason,
    },
    createdAt: new Date().toISOString(),
  };
  state.decisions.push(newDec);

  if (evidenceSigned) {
    state.signatures.push({
      id: `SIG-${newDec.id}-EV`,
      decisionId: newDec.id,
      vendorId,
      slot: 'evidence',
      signerPersona: 'risk_analyst',
      signerName: 'Countersign Evidence Gate Engine',
      reason: `All six hard gates passed and coverage ${output.coverage}% >= ${output.minCoverageRequired}% minimum.`,
      signedAt: new Date().toISOString(),
    });
  }

  appendAuditEvent(state, {
    eventType: 'ASSESSMENT_COMPUTED',
    actorPersona: actor,
    entityType: 'assessment',
    entityId: assessment.id,
    payload: {
      vendorId,
      version,
      policyVersionId: policy.id,
      inherent: assessment.inherent,
      residual: assessment.residual,
      coverage: assessment.coverage,
      gates: assessment.gates,
      recommendation: assessment.recommendation,
      evidenceHash,
      reason,
    },
  });

  return assessment;
}

export function buildInitialSeedState(): WorkspaceState {
  const seedTs = '2026-12-26T08:00:00.000Z';
  const state: WorkspaceState = {
    workspace: {
      id: 'ws_seed_template',
      name: 'Meridian Delta Bank — Seed Template',
      isSeed: true,
      asOf: '2026-12-26',
      aiEnabled: true,
      activePolicyId: DEFAULT_POLICY.id,
      version: 1,
      dailyModelCalls: 0,
      dailyModelCallsDate: '2026-12-26',
      lastActiveAt: seedTs,
      createdAt: seedTs,
    },
    policyVersions: [
      {
        id: DEFAULT_POLICY.id,
        version: 1,
        name: DEFAULT_POLICY.name,
        controlCap: DEFAULT_POLICY.controlCap,
        config: DEFAULT_POLICY,
        reason: 'Baseline Meridian Delta Bank Third-Party & AI Risk Policy aligned to DORA Art. 30 and BD PDPO.',
        publishedBy: 'admin',
        createdAt: seedTs,
      },
    ],
    vendors: [],
    requests: [],
    answers: [],
    documents: [],
    chunks: [],
    findings: [],
    contradictions: [],
    assessments: [],
    contracts: [],
    clauses: [],
    dependencies: [],
    bids: [],
    decisions: [],
    signatures: [],
    conditions: [],
    tasks: [],
    agentRuns: [],
    agentSteps: [],
    memoryItems: [],
    modelEgress: [],
    auditEvents: [],
    automationRules: AUTOMATION_RULES_SEED.map((r) => ({ ...r })),
  };

  appendAuditEvent(state, {
    eventType: 'POLICY_PUBLISHED',
    actorPersona: 'admin',
    entityType: 'policy_version',
    entityId: DEFAULT_POLICY.id,
    payload: { version: 1, controlCap: DEFAULT_POLICY.controlCap, name: DEFAULT_POLICY.name },
    timestampIso: seedTs,
  });

  for (const spec of SEED_VENDOR_SPECS) {
    const ratings = parseRatingsString(spec.ratingsCode);
    const grades = parseGradesString(spec.gradesCode);

    state.vendors.push({
      id: spec.id,
      name: spec.name,
      service: spec.service,
      category: spec.category,
      isContracted: spec.isContracted,
      ratings,
      annualSpendUsd: spec.annualSpendUsd,
      renewalDate: spec.renewalDate,
      noticeDays: spec.noticeDays,
      upliftPct: spec.upliftPct,
      assuranceExpiryDate: spec.assuranceExpiryDate,
      threeYearCostUsd: spec.threeYearCostUsd ?? null,
      fitScore: spec.fitScore ?? null,
      d5Loaded: false,
      version: 1,
    });

    if (spec.id === 'V01') {
      state.requests.push({
        id: 'REQ-V01',
        vendorId: 'V01',
        requesterPersona: 'requester',
        title: 'Adopt ScribeWell AI for Retail & SME Call Notes',
        description: 'Transcribe and summarize branch relationship-manager calls for CRM capture in Dhaka.',
        proposedSpendUsd: 96000,
        status: 'in_review',
        triageSummary: { preliminaryTier: 'High', inherentEstimate: 81.3, aiWorkload: true },
        createdAt: '2026-11-15T09:00:00Z',
      });
    }

    const { documents, findings } = buildVendorDocumentsAndFindings(spec);
    for (const d of documents) {
      const { quarantined } = detectAndQuarantineInjections(d.id, d.content);
      const docRec: DocumentRecord = {
        id: d.id,
        vendorId: d.vendorId,
        title: d.title,
        docType: d.docType,
        classification: d.classification,
        validFrom: d.validFrom,
        validTo: d.validTo,
        content: d.content,
        sha256: sha256Hex(d.content),
        quarantineFindings: quarantined,
        createdAt: seedTs,
      };
      state.documents.push(docRec);
      state.chunks.push(...chunkDocumentByHeading(docRec));
    }

    for (const f of findings) {
      state.findings.push({
        ...f,
        proposedGrade: f.proposedGrade as Grade,
        acceptedGrade: f.acceptedGrade as Grade,
        sourceMode: 'Rules mode',
        createdAt: seedTs,
      });
    }

    for (const q of QUESTION_META) {
      const grade = grades[q.id];
      const matchFinding = findings.find((x) => x.questionId === q.id);
      state.answers.push({
        id: `ANS-${spec.id}-${q.id}`,
        vendorId: spec.id,
        questionId: q.id,
        vendorClaim: matchFinding?.quote ?? (grade === '-' ? 'Not applicable' : `${spec.name} response for ${q.id}`),
        notes: matchFinding?.reason ?? '',
        grade,
        applicable: grade !== '-',
        updatedBy: 'risk_analyst',
        updatedAt: seedTs,
      });
    }

    // Dependencies (normalize NG -> V06 so Northgate is both V06 and NG)
    spec.dependsOn.forEach((dep, idx) => {
      state.dependencies.push({
        id: `DEP-${spec.id}-${idx + 1}`,
        vendorId: spec.id,
        dependsOnId: dep === 'NG' ? 'V06' : dep,
        dependencyType: 'fourth_party',
        criticality: 'high',
      });
    });

    // Contract & clauses
    const contractId = `CNT-${spec.id}`;
    state.contracts.push({
      id: contractId,
      vendorId: spec.id,
      documentId: documents.find((d) => d.docType === 'contract')?.id ?? null,
      title: `${spec.name} Master Services Agreement`,
      renewalDate: spec.renewalDate,
      noticeDays: spec.noticeDays,
      upliftPct: spec.upliftPct,
      autoRenews: spec.id === 'V01' || spec.id === 'V05',
      status: spec.isContracted ? 'active' : 'draft',
    });

    if (spec.id === 'V01') {
      for (const cl of V01_CLAUSE_PLAYBOOK) {
        state.clauses.push({
          id: `CLS-V01-${cl.clauseCode}`,
          contractId,
          vendorId: 'V01',
          clauseCode: cl.clauseCode,
          title: cl.title,
          doraRef: cl.doraRef,
          status: cl.v01InitialStatus,
          quote: cl.quoteInitial,
          riskSummary: cl.riskSummary,
          redlineText: cl.redlineText,
          fallbackText: cl.fallbackText,
        });
      }
      const v01Contras = detectContradictionsRulesMode(
        documents.map((d) => ({ id: d.id, docType: d.docType, content: d.content }))
      );
      for (const c of v01Contras) {
        state.contradictions.push({
          ...c,
          vendorId: 'V01',
          id: `CTR-V01-${c.questionId}`,
          vendorId: 'V01',
        });
      }
    }

    // Sourcing bids for call notes
    if (spec.threeYearCostUsd && spec.fitScore) {
      state.bids.push({
        id: `BID-${spec.id}`,
        rfpName: 'Call Notes & AI Summarization RFP 2026',
        vendorId: spec.id,
        threeYearCostUsd: spec.threeYearCostUsd,
        fitScore: spec.fitScore,
        notes: spec.id === 'V01' ? 'Cheapest bid; subject to clearing D1-D4 gates.' : 'Call notes bidder.',
      });
    }

    // Assessment + initial decision
    const assessment = recomputeVendorAssessment(
      state,
      spec.id,
      'risk_analyst',
      `Seed onboarding evaluation for ${spec.name}`
    );

    // If contracted & APPROVE/CONDITIONAL, seed historical approval signatures so audit receipt replay works out of the box!
    if (spec.isContracted && (assessment.recommendation === 'APPROVE' || assessment.recommendation === 'CONDITIONAL')) {
      const dec = getLatestDecision(state, spec.id)!;
      dec.outcome = assessment.recommendation === 'CONDITIONAL' ? 'CONDITIONAL_APPROVED' : 'APPROVED';
      state.signatures.push({
        id: `SIG-${dec.id}-RA`,
        decisionId: dec.id,
        vendorId: spec.id,
        slot: 'people',
        signerPersona: 'risk_approver',
        signerName: PERSONA_META.risk_approver.holderName,
        reason: `Initial seed approval at residual risk ${assessment.residual} (${assessment.tier}).`,
        signedAt: '2026-06-15T10:00:00Z',
      });
      if (assessment.approversRequired === 2) {
        state.signatures.push({
          id: `SIG-${dec.id}-PA`,
          decisionId: dec.id,
          vendorId: spec.id,
          slot: 'people',
          signerPersona: 'procurement_approver',
          signerName: PERSONA_META.procurement_approver.holderName,
          reason: `Commercial terms and $${(spec.annualSpendUsd / 1000).toFixed(0)}k annual budget approved.`,
          signedAt: '2026-06-15T11:30:00Z',
        });
      }
      if (spec.id === 'V04') {
        state.conditions.push({
          id: 'COND-V04-1',
          decisionId: dec.id,
          vendorId: 'V04',
          title: 'Submit quarterly disaster recovery failover report for Dhaka payment rails.',
          ownerPersona: 'risk_analyst',
          dueDate: '2027-03-31',
          status: 'open',
        });
      }
    }
  }

  // Fourth-party AM -> V06 dependency
  state.dependencies.push({
    id: 'DEP-AM-NG',
    vendorId: 'AM',
    dependsOnId: 'V06',
    dependencyType: 'infrastructure',
    criticality: 'critical',
  });

  // Seed initial renewal task for HireLens (missed notice 2026-12-21) & CourierGrid (due 2026-12-30)
  state.tasks.push(
    {
      id: 'TSK-SEED-V05',
      vendorId: 'V05',
      title: 'HireLens notice deadline (2026-12-21) missed by 5 days while BLOCKED G6 — remediate before 2027-01-20 renewal ($82.5k).',
      taskType: 'renewal_escalation',
      ownerPersona: 'procurement_approver',
      dueDate: '2026-12-21',
      status: 'escalated',
      escalated: true,
      dedupeKey: 'seed-notice-missed-V05',
      createdAt: seedTs,
    },
    {
      id: 'TSK-SEED-V10',
      vendorId: 'V10',
      title: 'CourierGrid renewal notice deadline in 4 days (2026-12-30).',
      taskType: 'renewal_notice',
      ownerPersona: 'procurement_approver',
      dueDate: '2026-12-30',
      status: 'open',
      escalated: false,
      dedupeKey: 'notice-V10-2026-12-30',
      createdAt: seedTs,
    }
  );

  // Seed 4-layer memory items
  state.memoryItems.push(
    {
      id: 'MEM-CASE-V01',
      layer: 'case',
      vendorId: 'V01',
      title: 'ScribeWell D1–D4 open contradictions',
      content: 'Three contradictions active on Q4 (24h vs 10 business days), Q6 (Singapore vs Cedar Speech Virginia), and Q8 (no training vs de-identified improvement).',
      sourceQuote: 'Provider may use de-identified Customer Content to improve its models and services.',
      validFrom: '2026-12-26',
      validTo: null,
      supersededBy: null,
      active: true,
      approvedBy: 'risk_analyst',
      createdAt: seedTs,
    },
    {
      id: 'MEM-VND-V01-CEDAR',
      layer: 'vendor',
      vendorId: 'V01',
      title: 'ScribeWell overflow subprocessor Cedar Speech in Virginia, US',
      content: 'D4 subprocessor register routes overflow transcription to Virginia, United States, breaching Meridian Delta Bank BD/SG residency policy.',
      sourceQuote: 'Overflow transcription is performed by Cedar Speech in Virginia, United States.',
      validFrom: '2026-11-15',
      validTo: null,
      supersededBy: null,
      active: true,
      approvedBy: 'risk_analyst',
      createdAt: seedTs,
    },
    {
      id: 'MEM-VND-V09-EXP',
      layer: 'vendor',
      vendorId: 'V09',
      title: 'ShieldPoint SOC 2 assurance expires 2027-01-10',
      content: 'Q1 Grade A reliance ends 2027-01-10; Sentinel will auto-downgrade Q1 to E if renewed certificate is not uploaded.',
      sourceQuote: 'ShieldPoint holds an active ISO/IEC 27001 and SOC 2 Type II report valid until 2027-01-10 with zero open critical non-conformities.',
      validFrom: '2026-01-11',
      validTo: '2027-01-10',
      supersededBy: null,
      active: true,
      approvedBy: 'risk_analyst',
      createdAt: seedTs,
    },
    {
      id: 'MEM-PREC-V04',
      layer: 'precedent',
      vendorId: 'V04',
      title: 'PayStream Rails approved with DR reporting condition',
      content: 'High-inherent payment rail (I=72.5) approved by Risk Approver + Procurement Approver with quarterly DR test condition.',
      sourceQuote: 'DR test report dated 2026-09-18 confirms successful failover within 2-hour RTO and 15-minute RPO.',
      validFrom: '2026-06-15',
      validTo: '2027-06-30',
      supersededBy: null,
      active: true,
      approvedBy: 'risk_approver',
      createdAt: seedTs,
    },
    {
      id: 'MEM-CORR-01',
      layer: 'correction',
      vendorId: null,
      title: 'Proposed rule: Treat "enhance algorithms" & "de-identified improvement" as Q8 training',
      content: 'Analyst correction: paraphrases such as "retain and analyse customer inputs to enhance its algorithms" must be classified under Q8 (training use) as Grade N/X.',
      sourceQuote: 'Provider may use de-identified Customer Content to improve its models and services.',
      validFrom: '2026-12-26',
      validTo: null,
      supersededBy: null,
      active: false, // Inactive until Admin approves!
      approvedBy: null,
      createdAt: seedTs,
    }
  );

  // Seed initial agent run for V01
  state.agentRuns.push({
    id: 'RUN-SEED-V01',
    vendorId: 'V01',
    triggerType: 'seed_baseline',
    mode: 'Rules mode',
    status: 'completed',
    modelCalls: 0,
    totalTokens: 0,
    durationMs: 42,
    memoriesUsed: ['MEM-VND-V01-CEDAR'],
    createdAt: seedTs,
  });
  state.agentSteps.push(
    {
      id: 'STP-SEED-1',
      runId: 'RUN-SEED-V01',
      stepOrder: 1,
      agentName: 'Evidence',
      mode: 'Rules mode',
      status: 'completed',
      modelId: null,
      tokens: 0,
      durationMs: 12,
      output: {
        claimsExtracted: 12,
        quarantinedPassages: 1,
        note: 'Quarantined D4 prompt injection; extracted expiry 2026-09-30 on D2.',
      },
      quotesVerified: 12,
      unsupportedDropped: 0,
    },
    {
      id: 'STP-SEED-2',
      runId: 'RUN-SEED-V01',
      stepOrder: 2,
      agentName: 'Contract',
      mode: 'Rules mode',
      status: 'completed',
      modelId: null,
      tokens: 0,
      durationMs: 10,
      output: {
        conflicts: ['C2', 'C3', 'C6'],
        missing: ['C8'],
        weak: ['C10'],
      },
      quotesVerified: 9,
      unsupportedDropped: 0,
    },
    {
      id: 'STP-SEED-3',
      runId: 'RUN-SEED-V01',
      stepOrder: 3,
      agentName: 'Crosscheck',
      mode: 'Rules mode',
      status: 'completed',
      modelId: null,
      tokens: 0,
      durationMs: 11,
      output: {
        contradictionsFound: 3,
        questions: ['Q4', 'Q6', 'Q8'],
      },
      quotesVerified: 6,
      unsupportedDropped: 0,
    },
    {
      id: 'STP-SEED-4',
      runId: 'RUN-SEED-V01',
      stepOrder: 4,
      agentName: 'Challenger',
      mode: 'Rules mode',
      status: 'completed',
      modelId: null,
      tokens: 0,
      durationMs: 9,
      output: {
        counterCase:
          'Even if ScribeWell is cheapest ($288k 3-yr), D3 §4.2 allows model improvement on de-identified data, D4 discloses US overflow (Cedar Speech), and D2 SOC 2 expired 2026-09-30. Approving now violates Gates G1, G2, G3, G5.',
      },
      quotesVerified: 3,
      unsupportedDropped: 0,
    }
  );

  return state;
}

export class DomainActionError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function assertPersonaPermission(
  state: WorkspaceState,
  persona: Persona,
  action: Parameters<typeof hasPermission>[1],
  entityType: string,
  entityId: string
): void {
  if (!hasPermission(persona, action)) {
    appendAuditEvent(state, {
      eventType: 'PERMISSION_REFUSED',
      actorPersona: persona,
      entityType,
      entityId,
      payload: { action, persona, reason: `Persona '${persona}' lacks permission '${action}'.` },
    });
    throw new DomainActionError(
      403,
      'FORBIDDEN_PERSONA',
      `Action '${action}' is refused for persona '${PERSONA_META[persona].label}'.`
    );
  }
}

export function createOnboardingRequest(
  state: WorkspaceState,
  persona: Persona,
  input: {
    name: string;
    service: string;
    description: string;
    annualSpendUsd: number;
    hasAi?: boolean;
    highSensitivity?: boolean;
  }
): { vendorId: string; requestId: string; assessment: AssessmentRecord } {
  assertPersonaPermission(state, persona, 'create_request', 'request', 'new');
  const cleanName = input.name.trim();
  const cleanService = input.service.trim();
  if (!cleanName || !cleanService) {
    throw new DomainActionError(400, 'INVALID_INPUT', 'Vendor name and service are required.');
  }
  const spend = Math.max(0, Math.round(Number(input.annualSpendUsd) || 0));
  const combined = `${cleanService} ${input.description}`.toLowerCase();
  const hasAi = input.hasAi ?? /\b(ai|llm|model|chatbot|ml|transcrib|scoring)\b/.test(combined);
  const highSens =
    input.highSensitivity ?? /\b(customer|pii|payment|kyc|account|card|call|credit|hr|cv)\b/.test(combined);

  const ratings = {
    dataSensitivity: highSens ? 4 : 2,
    serviceCriticality: spend >= 200000 ? 3 : 2,
    aiAutonomyImpact: hasAi ? 3 : 0,
    accessDepth: highSens ? 3 : 2,
    locationTransfer: 2,
    replacementDifficulty: 2,
  };

  const idx = state.vendors.length + 1;
  const vendorId = `V${String(idx).padStart(2, '0')}`;
  const reqId = `REQ-${vendorId}`;

  state.vendors.push({
    id: vendorId,
    name: cleanName,
    service: cleanService,
    category: hasAi ? 'AI & Automation' : 'Enterprise Services',
    isContracted: false,
    ratings,
    annualSpendUsd: spend,
    renewalDate: null,
    noticeDays: null,
    upliftPct: null,
    assuranceExpiryDate: null,
    threeYearCostUsd: spend * 3,
    fitScore: 80,
    d5Loaded: false,
    version: 1,
  });

  for (const q of QUESTION_META) {
    const applicable = hasAi || (q.id !== 'Q8' && q.id !== 'Q9');
    state.answers.push({
      id: `ANS-${vendorId}-${q.id}`,
      vendorId,
      questionId: q.id,
      vendorClaim: '',
      notes: applicable ? 'Awaiting vendor questionnaire & evidence upload.' : 'Not applicable (non-AI service).',
      grade: applicable ? 'S' : '-',
      applicable,
      updatedBy: persona,
      updatedAt: new Date().toISOString(),
    });
  }

  state.contracts.push({
    id: `CNT-${vendorId}`,
    vendorId,
    documentId: null,
    title: `${cleanName} Proposed Agreement`,
    renewalDate: null,
    noticeDays: null,
    upliftPct: null,
    autoRenews: false,
    status: 'draft',
  });

  const assessment = recomputeVendorAssessment(state, vendorId, persona, `Intake triage for ${cleanName}`);

  state.requests.unshift({
    id: reqId,
    vendorId,
    requesterPersona: persona,
    title: `Onboard ${cleanName} (${cleanService})`,
    description: input.description.trim() || `${cleanService} onboarding request.`,
    proposedSpendUsd: spend,
    status: 'questionnaire_sent',
    triageSummary: {
      preliminaryTier: assessment.tier,
      inherent: assessment.inherent,
      aiApplicable: hasAi,
      approversRequired: assessment.approversRequired,
    },
    createdAt: new Date().toISOString(),
  });

  appendAuditEvent(state, {
    eventType: 'REQUEST_CREATED',
    actorPersona: persona,
    entityType: 'request',
    entityId: reqId,
    payload: { vendorId, name: cleanName, service: cleanService, annualSpendUsd: spend, inherent: assessment.inherent },
  });

  return { vendorId, requestId: reqId, assessment };
}

export function saveQuestionnaireAnswer(
  state: WorkspaceState,
  persona: Persona,
  input: { vendorId: string; questionId: QuestionId; vendorClaim: string; notes: string; applicable?: boolean }
): void {
  assertPersonaPermission(state, persona, 'edit_questionnaire', 'answer', `${input.vendorId}-${input.questionId}`);
  const ans = state.answers.find((a) => a.vendorId === input.vendorId && a.questionId === input.questionId);
  if (!ans) throw new DomainActionError(404, 'NOT_FOUND', 'Questionnaire item not found.');

  ans.vendorClaim = input.vendorClaim.slice(0, 2000);
  ans.notes = input.notes.slice(0, 2000);
  if (typeof input.applicable === 'boolean') {
    ans.applicable = input.applicable;
    if (!input.applicable) ans.grade = '-';
    else if (ans.grade === '-') ans.grade = 'S';
  }
  ans.updatedBy = persona;
  ans.updatedAt = new Date().toISOString();

  appendAuditEvent(state, {
    eventType: 'QUESTIONNAIRE_UPDATED',
    actorPersona: persona,
    entityType: 'answer',
    entityId: ans.id,
    payload: { vendorId: input.vendorId, questionId: input.questionId, applicable: ans.applicable },
  });
}

export function ingestVendorDocument(
  state: WorkspaceState,
  persona: Persona,
  input: {
    vendorId: string;
    docId?: string;
    title: string;
    docType: 'questionnaire' | 'assurance' | 'contract' | 'subprocessor' | 'remediation';
    classification: DataClassification;
    content: string;
    validFrom?: string | null;
    validTo?: string | null;
  }
): { document: DocumentRecord; newFindings: FindingRecord[] } {
  assertPersonaPermission(state, persona, 'upload_document', 'document', input.vendorId);
  if (Buffer.byteLength(input.content, 'utf8') > 200 * 1024) {
    throw new DomainActionError(413, 'TEXT_TOO_LARGE', 'Document text exceeds 200 KB limit.');
  }
  const vendor = state.vendors.find((v) => v.id === input.vendorId);
  if (!vendor) throw new DomainActionError(404, 'NOT_FOUND', 'Vendor not found.');

  const docId = input.docId ?? `DOC-${input.vendorId}-${state.documents.filter((d) => d.vendorId === input.vendorId).length + 1}`;
  const { quarantined } = detectAndQuarantineInjections(docId, input.content);
  const docRec: DocumentRecord = {
    id: docId,
    vendorId: input.vendorId,
    title: input.title.trim() || 'Uploaded Evidence',
    docType: input.docType,
    classification: input.classification,
    validFrom: input.validFrom ?? state.workspace.asOf,
    validTo: input.validTo ?? null,
    content: input.content,
    sha256: sha256Hex(input.content),
    quarantineFindings: quarantined,
    createdAt: new Date().toISOString(),
  };

  if (!state.documents.some((d) => d.id === docId)) {
    state.documents.push(docRec);
    state.chunks.push(...chunkDocumentByHeading(docRec));
  }

  const extraction = extractFindingsRulesMode(docId, input.content, state.workspace.asOf);
  const newFindings: FindingRecord[] = extraction.claims.map((c, idx) => {
    const rec: FindingRecord = {
      id: `F-${docId}-${c.questionId}-${Date.now()}-${idx}`,
      vendorId: input.vendorId,
      questionId: c.questionId,
      documentId: docId,
      proposedGrade: c.proposedGrade,
      acceptedGrade: null,
      quote: c.quote,
      certainty: c.certainty,
      reason: c.reason,
      status: 'pending',
      sourceMode: 'Rules mode',
      createdAt: new Date().toISOString(),
    };
    state.findings.push(rec);
    return rec;
  });

  if (quarantined.length > 0) {
    appendAuditEvent(state, {
      eventType: 'INJECTION_QUARANTINED',
      actorPersona: persona,
      entityType: 'document',
      entityId: docId,
      payload: {
        vendorId: input.vendorId,
        quarantinedCount: quarantined.length,
        patterns: quarantined.map((q) => q.patternMatched),
      },
    });
  }

  appendAuditEvent(state, {
    eventType: 'DOCUMENT_INGESTED',
    actorPersona: persona,
    entityType: 'document',
    entityId: docId,
    payload: {
      vendorId: input.vendorId,
      title: docRec.title,
      classification: docRec.classification,
      sha256: docRec.sha256,
      extractedCount: newFindings.length,
    },
  });

  return { document: docRec, newFindings };
}

export function loadV01D5Package(state: WorkspaceState, persona: Persona): {
  document: DocumentRecord;
  newFindings: FindingRecord[];
} {
  assertPersonaPermission(state, persona, 'upload_document', 'document', 'DOC-V01-D5');
  const v01 = state.vendors.find((v) => v.id === 'V01');
  if (!v01) throw new DomainActionError(404, 'NOT_FOUND', 'V01 not found.');
  if (v01.d5Loaded) {
    const existingDoc = state.documents.find((d) => d.id === V01_DOCUMENTS.D5.id)!;
    const existingFindings = state.findings.filter((f) => f.documentId === V01_DOCUMENTS.D5.id);
    return { document: existingDoc, newFindings: existingFindings };
  }

  const res = ingestVendorDocument(state, persona, {
    vendorId: 'V01',
    docId: V01_DOCUMENTS.D5.id,
    title: V01_DOCUMENTS.D5.title,
    docType: 'remediation',
    classification: V01_DOCUMENTS.D5.classification,
    content: V01_DOCUMENTS.D5.content,
    validFrom: V01_DOCUMENTS.D5.validFrom,
    validTo: V01_DOCUMENTS.D5.validTo,
  });

  v01.d5Loaded = true;
  v01.assuranceExpiryDate = '2027-10-31';
  return res;
}

export function acceptFindingOrAll(
  state: WorkspaceState,
  persona: Persona,
  input: { vendorId: string; findingIds: string[]; overrideGrade?: Grade; reason?: string }
): AssessmentRecord {
  assertPersonaPermission(state, persona, 'accept_finding', 'vendor', input.vendorId);
  const vendor = state.vendors.find((v) => v.id === input.vendorId);
  if (!vendor) throw new DomainActionError(404, 'NOT_FOUND', 'Vendor not found.');

  for (const fId of input.findingIds) {
    const finding = state.findings.find((f) => f.id === fId && f.vendorId === input.vendorId);
    if (!finding) continue;
    const nextGrade = input.overrideGrade ?? finding.proposedGrade;
    finding.acceptedGrade = nextGrade;
    finding.status = 'accepted';
    if (input.reason) {
      finding.reason = `${finding.reason} [Analyst: ${input.reason}]`;
    }

    const ans = state.answers.find(
      (a) => a.vendorId === input.vendorId && a.questionId === finding.questionId
    );
    if (ans) {
      ans.grade = nextGrade;
      ans.vendorClaim = finding.quote;
      ans.notes = finding.reason;
      ans.updatedBy = persona;
      ans.updatedAt = new Date().toISOString();
    }

    appendAuditEvent(state, {
      eventType: 'FINDING_ACCEPTED',
      actorPersona: persona,
      entityType: 'finding',
      entityId: finding.id,
      payload: {
        vendorId: input.vendorId,
        questionId: finding.questionId,
        acceptedGrade: nextGrade,
        quote: finding.quote,
      },
    });
  }

  // If V01 has D5 loaded and Q4, Q6, Q8 are now Grade D (no longer X), mark contradictions resolved & update C2/C3/C6/C8 clauses
  if (input.vendorId === 'V01' && vendor.d5Loaded) {
    const grades = getVendorGrades(state, 'V01');
    if (grades.Q4 !== 'X' && grades.Q6 !== 'X' && grades.Q8 !== 'X') {
      for (const c of state.contradictions.filter((x) => x.vendorId === 'V01')) {
        c.status = 'resolved';
      }
      for (const cls of state.clauses.filter((x) => x.vendorId === 'V01')) {
        const tmpl = V01_CLAUSE_PLAYBOOK.find((t) => t.clauseCode === cls.clauseCode);
        if (tmpl) {
          cls.status = tmpl.v01AfterD5Status;
          cls.quote = tmpl.quoteAfterD5;
        }
      }
      const oldMem = state.memoryItems.find((m) => m.id === 'MEM-VND-V01-CEDAR');
      if (oldMem && !oldMem.supersededBy) {
        const newMemId = 'MEM-VND-V01-SG-D5';
        oldMem.supersededBy = newMemId;
        oldMem.validTo = state.workspace.asOf;
        state.memoryItems.push({
          id: newMemId,
          layer: 'vendor',
          vendorId: 'V01',
          title: 'ScribeWell D5 addendum locks Singapore residency & removes Cedar Speech',
          content: 'Binding D5 addendum eliminates Cedar Speech overflow and enforces Singapore-only processing plus 24h incident notice and no-training guarantee.',
          sourceQuote: 'Customer Content will be stored and processed only in Singapore.',
          validFrom: state.workspace.asOf,
          validTo: '2027-10-31',
          supersededBy: null,
          active: true,
          approvedBy: persona,
          createdAt: new Date().toISOString(),
        });
      }
    }
  }

  return recomputeVendorAssessment(state, input.vendorId, persona, 'Findings accepted by analyst');
}

export function signVendorDecision(
  state: WorkspaceState,
  persona: Persona,
  input: { vendorId: string; action: 'approve' | 'reject'; reason: string }
): DecisionRecord {
  const vendor = state.vendors.find((v) => v.id === input.vendorId);
  if (!vendor) throw new DomainActionError(404, 'NOT_FOUND', 'Vendor not found.');
  const cleanReason = input.reason.trim();
  if (!cleanReason) {
    throw new DomainActionError(400, 'REASON_REQUIRED', 'Approvers must record a written reason before signing.');
  }

  const assessment = getLatestAssessment(state, input.vendorId);
  const decision = getLatestDecision(state, input.vendorId);
  if (!assessment || !decision) {
    throw new DomainActionError(404, 'NOT_FOUND', 'Assessment or decision record missing.');
  }

  // Server-enforced separation of duties & RBAC
  const permNeeded = input.action === 'approve' ? 'approve_decision' : 'reject_decision';
  if (!hasPermission(persona, permNeeded)) {
    appendAuditEvent(state, {
      eventType: 'APPROVAL_REFUSED',
      actorPersona: persona,
      entityType: 'decision',
      entityId: decision.id,
      payload: {
        vendorId: input.vendorId,
        action: input.action,
        reason: `Persona '${persona}' is not permitted to ${input.action} vendor decisions (separation of duties).`,
      },
    });
    throw new DomainActionError(
      403,
      'FORBIDDEN_APPROVER',
      `Refused: '${PERSONA_META[persona].label}' cannot ${input.action} decisions. Only Risk Approver or Procurement Approver may countersign.`
    );
  }

  if (input.action === 'reject') {
    decision.outcome = 'REJECTED';
    state.signatures.push({
      id: `SIG-${decision.id}-${persona}-${Date.now()}`,
      decisionId: decision.id,
      vendorId: input.vendorId,
      slot: 'people',
      signerPersona: persona,
      signerName: PERSONA_META[persona].holderName,
      reason: cleanReason,
      signedAt: new Date().toISOString(),
    });
    appendAuditEvent(state, {
      eventType: 'DECISION_REJECTED',
      actorPersona: persona,
      entityType: 'decision',
      entityId: decision.id,
      payload: { vendorId: input.vendorId, reason: cleanReason },
    });
    return decision;
  }

  // Approval checks: gates MUST be empty and coverage met
  if (assessment.gates.length > 0 || !decision.evidenceSigned) {
    appendAuditEvent(state, {
      eventType: 'APPROVAL_REFUSED',
      actorPersona: persona,
      entityType: 'decision',
      entityId: decision.id,
      payload: {
        vendorId: input.vendorId,
        gates: assessment.gates,
        coverage: assessment.coverage,
        reason: 'Cannot approve while hard gates are open or evidence slot is unsigned.',
      },
    });
    throw new DomainActionError(
      422,
      'GATES_OPEN',
      `Refused: hard gates (${assessment.gates.join(', ') || 'coverage shortfall'}) block approval. Resolve open gates and accept updated evidence first.`
    );
  }

  // Same persona cannot sign twice on same decision!
  const alreadySigned = state.signatures.some(
    (s) => s.decisionId === decision.id && s.slot === 'people' && s.signerPersona === persona
  );
  if (alreadySigned) {
    appendAuditEvent(state, {
      eventType: 'APPROVAL_REFUSED',
      actorPersona: persona,
      entityType: 'decision',
      entityId: decision.id,
      payload: {
        vendorId: input.vendorId,
        signerPersona: persona,
        reason: 'Duplicate signature by same persona refused.',
      },
    });
    throw new DomainActionError(
      409,
      'DUPLICATE_SIGNER',
      `Refused: ${PERSONA_META[persona].label} has already signed this decision. A different accountable approver is required.`
    );
  }

  state.signatures.push({
    id: `SIG-${decision.id}-${persona}`,
    decisionId: decision.id,
    vendorId: input.vendorId,
    slot: 'people',
    signerPersona: persona,
    signerName: PERSONA_META[persona].holderName,
    reason: cleanReason,
    signedAt: new Date().toISOString(),
  });

  const peopleSigs = state.signatures.filter((s) => s.decisionId === decision.id && s.slot === 'people');
  if (peopleSigs.length >= assessment.approversRequired) {
    decision.outcome =
      assessment.recommendation === 'CONDITIONAL' ? 'CONDITIONAL_APPROVED' : 'APPROVED';

    // Convert V01 C10 Weak clause into an owned, dated condition task
    if (input.vendorId === 'V01') {
      const condId = `COND-${decision.id}-C10`;
      if (!state.conditions.some((c) => c.id === condId)) {
        const dueDate = addDaysIso(state.workspace.asOf, 30);
        state.conditions.push({
          id: condId,
          decisionId: decision.id,
          vendorId: 'V01',
          title: 'Cap annual price rise at 5% in executed MSA §11.3 before commercial signature.',
          ownerPersona: 'procurement_approver',
          dueDate,
          status: 'open',
        });
        state.tasks.push({
          id: `TSK-${condId}`,
          vendorId: 'V01',
          title: 'Condition: Cap ScribeWell annual fee uplift at 5% (replacing 12% draft §11.3).',
          taskType: 'approval_condition',
          ownerPersona: 'procurement_approver',
          dueDate,
          status: 'open',
          escalated: false,
          dedupeKey: condId,
          createdAt: new Date().toISOString(),
        });
      }
    }
  }

  appendAuditEvent(state, {
    eventType: 'DECISION_SIGNED',
    actorPersona: persona,
    entityType: 'decision',
    entityId: decision.id,
    payload: {
      vendorId: input.vendorId,
      signerPersona: persona,
      peopleSignaturesCount: peopleSigs.length,
      approversRequired: assessment.approversRequired,
      outcome: decision.outcome,
      reason: cleanReason,
    },
  });

  return decision;
}

export function advanceWorkspaceClock(
  state: WorkspaceState,
  persona: Persona,
  days: number
): {
  previousAsOf: string;
  nextAsOf: string;
  changes: string[];
} {
  assertPersonaPermission(state, persona, 'advance_clock', 'workspace', state.workspace.id);
  const previousAsOf = state.workspace.asOf;
  const nextAsOf = addDaysIso(previousAsOf, days);
  const changes: string[] = [];

  if (days === 0) {
    return { previousAsOf, nextAsOf, changes };
  }

  state.workspace.asOf = nextAsOf;

  // 1. Sentinel: check stored assurance expiry dates -> auto-move Q1 A -> E
  for (const v of state.vendors) {
    if (v.assuranceExpiryDate && v.assuranceExpiryDate < nextAsOf) {
      const q1 = state.answers.find((a) => a.vendorId === v.id && a.questionId === 'Q1');
      if (q1 && q1.grade === 'A') {
        q1.grade = 'E';
        q1.updatedBy = 'system';
        q1.updatedAt = new Date().toISOString();
        q1.notes = `Assurance expired on ${v.assuranceExpiryDate} (workspace clock ${nextAsOf}); automatically moved A -> E.`;
        const asm = recomputeVendorAssessment(
          state,
          v.id,
          'system',
          `Assurance report expired ${v.assuranceExpiryDate}`
        );
        const dedupe = `expiry-${v.id}-${v.assuranceExpiryDate}`;
        if (!state.tasks.some((t) => t.dedupeKey === dedupe)) {
          state.tasks.push({
            id: `TSK-EXP-${v.id}`,
            vendorId: v.id,
            title: `${v.name} assurance expired (${v.assuranceExpiryDate}); Q1 moved A -> E (${asm.recommendation} ${asm.gates.join(' ')}, R ${asm.residual}).`,
            taskType: 'assurance_expiry',
            ownerPersona: 'risk_analyst',
            dueDate: addDaysIso(nextAsOf, 7),
            status: 'open',
            escalated: false,
            dedupeKey: dedupe,
            createdAt: new Date().toISOString(),
          });
        }
        changes.push(`${v.name} (${v.id}) assurance expired ${v.assuranceExpiryDate}: Q1 A->E, now ${asm.recommendation} ${asm.gates.join(' ')} (R ${asm.residual}).`);
      }
    }

    // 2. Renewal notice deadlines & auto-renewals
    if (v.isContracted && v.renewalDate && v.noticeDays !== null && v.upliftPct !== null) {
      const ren = computeRenewalDetails(
        nextAsOf,
        v.renewalDate,
        v.noticeDays,
        v.annualSpendUsd,
        v.upliftPct
      );
      if (ren.noticeMissed) {
        const dedupe = `notice-passed-${v.id}-${ren.noticeDeadline}`;
        if (!state.tasks.some((t) => t.dedupeKey === dedupe)) {
          state.tasks.push({
            id: `TSK-NOT-${v.id}`,
            vendorId: v.id,
            title: `${v.name} notice deadline passed (${ren.noticeDeadline}); next-year projected cost $${(ren.nextYearCostUsd / 1000).toFixed(1)}k.`,
            taskType: 'renewal_notice_passed',
            ownerPersona: 'procurement_approver',
            dueDate: ren.noticeDeadline,
            status: 'escalated',
            escalated: true,
            dedupeKey: dedupe,
            createdAt: new Date().toISOString(),
          });
          changes.push(`${v.name} notice deadline (${ren.noticeDeadline}) passed.`);
        }
      }
      if (ren.renewed) {
        const dedupe = `renewed-${v.id}-${v.renewalDate}`;
        if (!state.tasks.some((t) => t.dedupeKey === dedupe)) {
          const asm = getLatestAssessment(state, v.id);
          state.tasks.push({
            id: `TSK-REN-${v.id}`,
            vendorId: v.id,
            title: `${v.name} renewed on ${v.renewalDate} at $${(ren.nextYearCostUsd / 1000).toFixed(1)}k while status is ${asm?.recommendation ?? 'OPEN'}.`,
            taskType: 'renewal_recorded',
            ownerPersona: 'risk_approver',
            dueDate: v.renewalDate,
            status: 'escalated',
            escalated: true,
            dedupeKey: dedupe,
            createdAt: new Date().toISOString(),
          });
          appendAuditEvent(state, {
            eventType: 'RENEWAL_RECORDED',
            actorPersona: 'system',
            entityType: 'vendor',
            entityId: v.id,
            payload: {
              vendorId: v.id,
              renewalDate: v.renewalDate,
              nextYearCostUsd: ren.nextYearCostUsd,
              statusAtRenewal: asm?.recommendation ?? 'UNKNOWN',
            },
          });
          changes.push(`${v.name} renewal recorded (${v.renewalDate}, $${(ren.nextYearCostUsd / 1000).toFixed(1)}k).`);
        }
      }
    }
  }

  // 3. Escalate overdue tasks
  for (const t of state.tasks) {
    if (t.status === 'open' && t.dueDate < nextAsOf) {
      t.status = 'escalated';
      t.escalated = true;
    }
  }

  appendAuditEvent(state, {
    eventType: 'CLOCK_ADVANCED',
    actorPersona: persona,
    entityType: 'workspace',
    entityId: state.workspace.id,
    payload: { previousAsOf, nextAsOf, days, changesCount: changes.length, changes },
  });

  return { previousAsOf, nextAsOf, changes };
}

export function publishPolicyVersion(
  state: WorkspaceState,
  persona: Persona,
  input: { controlCap: number; reason: string; name?: string }
): { policyId: string; affectedCount: number } {
  assertPersonaPermission(state, persona, 'manage_policy', 'policy', 'new');
  const reason = input.reason.trim();
  if (!reason) throw new DomainActionError(400, 'REASON_REQUIRED', 'Policy publish reason is required.');
  const cap = Number(input.controlCap);
  if (Number.isNaN(cap) || cap < 0 || cap > 1) {
    throw new DomainActionError(400, 'INVALID_CAP', 'Control cap must be between 0.00 and 1.00.');
  }

  const nextVer = state.policyVersions.length + 1;
  const id = `pol_v${nextVer}`;
  const current = getActivePolicy(state);
  const nextConfig: PolicyConfig = {
    ...current,
    id,
    version: nextVer,
    name: input.name?.trim() || `${current.name.split(' v')[0]} v${nextVer}`,
    controlCap: cap,
  };

  state.policyVersions.push({
    id,
    version: nextVer,
    name: nextConfig.name,
    controlCap: cap,
    config: nextConfig,
    reason,
    publishedBy: persona,
    createdAt: new Date().toISOString(),
  });
  state.workspace.activePolicyId = id;

  let affectedCount = 0;
  for (const v of state.vendors) {
    const prev = getLatestAssessment(state, v.id);
    const next = recomputeVendorAssessment(state, v.id, persona, `Policy v${nextVer} published: ${reason}`);
    if (prev && (prev.recommendation !== next.recommendation || prev.tier !== next.tier)) {
      affectedCount++;
    }
  }

  appendAuditEvent(state, {
    eventType: 'POLICY_PUBLISHED',
    actorPersona: persona,
    entityType: 'policy_version',
    entityId: id,
    payload: { version: nextVer, controlCap: cap, reason, affectedCount },
  });

  return { policyId: id, affectedCount };
}
