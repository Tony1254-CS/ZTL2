import { AssessmentOutput, GateId, Grade, InherentRatings, PolicyConfig, QuestionId, Recommendation, RiskTier } from './engine';
import { ContradictionPair, QuarantineFinding } from './rules-analyzer';
import { DataClassification, Persona } from './seed-data';
import { AuditChainEvent } from './governance';

export interface WorkspaceMeta {
  id: string;
  name: string;
  isSeed: boolean;
  asOf: string;
  aiEnabled: boolean;
  activePolicyId: string;
  version: number;
  dailyModelCalls: number;
  dailyModelCallsDate: string;
  lastActiveAt: string;
  createdAt: string;
}

export interface PolicyVersionRecord {
  id: string;
  version: number;
  name: string;
  controlCap: number;
  config: PolicyConfig;
  reason: string;
  publishedBy: string;
  createdAt: string;
}

export interface VendorRecord {
  id: string;
  name: string;
  service: string;
  category: string;
  isContracted: boolean;
  ratings: InherentRatings;
  annualSpendUsd: number;
  renewalDate: string | null;
  noticeDays: number | null;
  upliftPct: number | null;
  assuranceExpiryDate: string | null;
  threeYearCostUsd: number | null;
  fitScore: number | null;
  d5Loaded: boolean;
  version: number;
}

export interface RequestRecord {
  id: string;
  vendorId: string;
  requesterPersona: string;
  title: string;
  description: string;
  proposedSpendUsd: number;
  status: string;
  triageSummary: Record<string, unknown>;
  createdAt: string;
}

export interface AnswerRecord {
  id: string;
  vendorId: string;
  questionId: QuestionId;
  vendorClaim: string;
  notes: string;
  grade: Grade;
  applicable: boolean;
  updatedBy: string;
  updatedAt: string;
}

export interface DocumentRecord {
  id: string;
  vendorId: string;
  title: string;
  docType: string;
  classification: DataClassification;
  validFrom: string | null;
  validTo: string | null;
  content: string;
  sha256: string;
  quarantineFindings: QuarantineFinding[];
  createdAt: string;
}

export interface ChunkRecord {
  id: string;
  documentId: string;
  vendorId: string;
  sectionTitle: string;
  content: string;
  classification: DataClassification;
  validFrom: string | null;
  validTo: string | null;
  sha256: string;
}

export interface FindingRecord {
  id: string;
  vendorId: string;
  questionId: QuestionId;
  documentId: string;
  proposedGrade: Grade;
  acceptedGrade: Grade | null;
  quote: string;
  certainty: 'High' | 'Medium' | 'Needs review';
  reason: string;
  status: 'pending' | 'accepted' | 'contested' | 'rejected';
  sourceMode: 'Live AI' | 'Rules mode';
  createdAt: string;
}

export interface AssessmentRecord {
  id: string;
  vendorId: string;
  version: number;
  policyVersionId: string;
  evidenceHash: string;
  inherent: number;
  effectiveness: number;
  residual: number;
  coverage: number;
  tier: RiskTier;
  gates: GateId[];
  recommendation: Recommendation;
  approversRequired: 1 | 2;
  snapshot: AssessmentOutput;
  createdAt: string;
}

export interface ContractRecord {
  id: string;
  vendorId: string;
  documentId: string | null;
  title: string;
  renewalDate: string | null;
  noticeDays: number | null;
  upliftPct: number | null;
  autoRenews: boolean;
  status: string;
}

export interface ClauseRecord {
  id: string;
  contractId: string;
  vendorId: string;
  clauseCode: string;
  title: string;
  doraRef: string;
  status: 'Present' | 'Weak' | 'Missing' | 'Conflict';
  quote: string;
  riskSummary: string;
  redlineText: string;
  fallbackText: string;
}

export interface DependencyRecord {
  id: string;
  vendorId: string;
  dependsOnId: string;
  dependencyType: string;
  criticality: string;
}

export interface BidRecord {
  id: string;
  rfpName: string;
  vendorId: string;
  threeYearCostUsd: number;
  fitScore: number;
  notes: string;
}

export interface DecisionRecord {
  id: string;
  vendorId: string;
  assessmentId: string;
  version: number;
  outcome: 'PENDING' | 'BLOCKED' | 'APPROVED' | 'CONDITIONAL_APPROVED' | 'REJECTED' | 'NEEDS_EVIDENCE';
  evidenceSigned: boolean;
  evidenceSignedAt: string | null;
  recommendation: Recommendation;
  snapshot: Record<string, unknown>;
  createdAt: string;
}

export interface SignatureRecord {
  id: string;
  decisionId: string;
  vendorId: string;
  slot: 'evidence' | 'people';
  signerPersona: Persona;
  signerName: string;
  reason: string;
  signedAt: string;
}

export interface ConditionRecord {
  id: string;
  decisionId: string;
  vendorId: string;
  title: string;
  ownerPersona: Persona;
  dueDate: string;
  status: 'open' | 'met' | 'overdue';
}

export interface TaskRecord {
  id: string;
  vendorId: string;
  title: string;
  taskType: string;
  ownerPersona: Persona;
  dueDate: string;
  status: 'open' | 'done' | 'escalated';
  escalated: boolean;
  dedupeKey: string | null;
  createdAt: string;
}

export interface AgentRunRecord {
  id: string;
  vendorId: string | null;
  triggerType: string;
  mode: 'Live AI' | 'Rules mode';
  status: 'completed' | 'fallback' | 'failed';
  modelCalls: number;
  totalTokens: number;
  durationMs: number;
  memoriesUsed: string[];
  createdAt: string;
}

export interface AgentStepRecord {
  id: string;
  runId: string;
  stepOrder: number;
  agentName: 'Intake' | 'Evidence' | 'Contract' | 'Crosscheck' | 'Challenger' | 'Negotiator' | 'Sentinel';
  mode: 'Live AI' | 'Rules mode';
  status: 'completed' | 'fallback' | 'skipped';
  modelId: string | null;
  tokens: number;
  durationMs: number;
  output: Record<string, unknown>;
  quotesVerified: number;
  unsupportedDropped: number;
}

export interface MemoryItemRecord {
  id: string;
  layer: 'case' | 'vendor' | 'precedent' | 'correction';
  vendorId: string | null;
  title: string;
  content: string;
  sourceQuote: string;
  validFrom: string | null;
  validTo: string | null;
  supersededBy: string | null;
  active: boolean;
  approvedBy: string | null;
  createdAt: string;
}

export interface ModelEgressRecord {
  id: string;
  purpose: string;
  documentIds: string[];
  classification: DataClassification;
  redactionCount: number;
  model: string;
  tokens: number;
  region: string;
  status: string;
  createdAt: string;
}

export interface AutomationRuleRecord {
  id: string;
  name: string;
  trigger: string;
  action: string;
  enabled: boolean;
  lastRunAt: string | null;
  lastStatus: string;
  retries: number;
}

export interface WorkspaceState {
  workspace: WorkspaceMeta;
  policyVersions: PolicyVersionRecord[];
  vendors: VendorRecord[];
  requests: RequestRecord[];
  answers: AnswerRecord[];
  documents: DocumentRecord[];
  chunks: ChunkRecord[];
  findings: FindingRecord[];
  contradictions: ContradictionPair[];
  assessments: AssessmentRecord[];
  contracts: ContractRecord[];
  clauses: ClauseRecord[];
  dependencies: DependencyRecord[];
  bids: BidRecord[];
  decisions: DecisionRecord[];
  signatures: SignatureRecord[];
  conditions: ConditionRecord[];
  tasks: TaskRecord[];
  agentRuns: AgentRunRecord[];
  agentSteps: AgentStepRecord[];
  memoryItems: MemoryItemRecord[];
  modelEgress: ModelEgressRecord[];
  auditEvents: AuditChainEvent[];
  automationRules: AutomationRuleRecord[];
}
