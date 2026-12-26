import { createHash } from 'crypto';
import { Persona } from './seed-data';

export type ActionPermission =
  | 'create_request'
  | 'edit_questionnaire'
  | 'upload_document'
  | 'accept_finding'
  | 'override_grade'
  | 'run_agents'
  | 'approve_decision'
  | 'reject_decision'
  | 'advance_clock'
  | 'manage_policy'
  | 'manage_ai'
  | 'manage_memory'
  | 'reset_workspace'
  | 'read_audit';

export const PERMISSION_MATRIX: Record<Persona, Record<ActionPermission, boolean>> = {
  requester: {
    create_request: true,
    edit_questionnaire: false,
    upload_document: true,
    accept_finding: false,
    override_grade: false,
    run_agents: true,
    approve_decision: false, // Server enforces separation of duties: requester can NEVER approve
    reject_decision: false,
    advance_clock: false,
    manage_policy: false,
    manage_ai: false,
    manage_memory: false,
    reset_workspace: true,
    read_audit: true,
  },
  risk_analyst: {
    create_request: true,
    edit_questionnaire: true,
    upload_document: true,
    accept_finding: true,
    override_grade: true,
    run_agents: true,
    approve_decision: false, // Analyst prepares evidence; approvers countersign
    reject_decision: false,
    advance_clock: true,
    manage_policy: false,
    manage_ai: false,
    manage_memory: true,
    reset_workspace: true,
    read_audit: true,
  },
  risk_approver: {
    create_request: false,
    edit_questionnaire: false,
    upload_document: false,
    accept_finding: false,
    override_grade: false,
    run_agents: true,
    approve_decision: true,
    reject_decision: true,
    advance_clock: false,
    manage_policy: false,
    manage_ai: false,
    manage_memory: false,
    reset_workspace: true,
    read_audit: true,
  },
  procurement_approver: {
    create_request: false,
    edit_questionnaire: false,
    upload_document: false,
    accept_finding: false,
    override_grade: false,
    run_agents: true,
    approve_decision: true,
    reject_decision: true,
    advance_clock: false,
    manage_policy: false,
    manage_ai: false,
    manage_memory: false,
    reset_workspace: true,
    read_audit: true,
  },
  vendor_contact: {
    create_request: false,
    edit_questionnaire: true,
    upload_document: true,
    accept_finding: false,
    override_grade: false,
    run_agents: false,
    approve_decision: false,
    reject_decision: false,
    advance_clock: false,
    manage_policy: false,
    manage_ai: false,
    manage_memory: false,
    reset_workspace: true,
    read_audit: false,
  },
  admin: {
    create_request: true,
    edit_questionnaire: true,
    upload_document: true,
    accept_finding: true,
    override_grade: true,
    run_agents: true,
    approve_decision: false, // Separation of duties: platform admin cannot sign vendor risk approvals
    reject_decision: false,
    advance_clock: true,
    manage_policy: true,
    manage_ai: true,
    manage_memory: true,
    reset_workspace: true,
    read_audit: true,
  },
  auditor: {
    create_request: false,
    edit_questionnaire: false,
    upload_document: false,
    accept_finding: false,
    override_grade: false,
    run_agents: false,
    approve_decision: false,
    reject_decision: false,
    advance_clock: false,
    manage_policy: false,
    manage_ai: false,
    manage_memory: false,
    reset_workspace: true,
    read_audit: true,
  },
};

export function hasPermission(persona: Persona, action: ActionPermission): boolean {
  return Boolean(PERMISSION_MATRIX[persona]?.[action]);
}

export function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      sorted[key] = sortKeysDeep(obj[key]);
    }
    return sorted;
  }
  return value;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeysDeep(value));
}

export function sha256Hex(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

export function computeAuditEventHash(previousHash: string, canonicalText: string): string {
  return sha256Hex(`${previousHash}\n${canonicalText}`);
}

export interface AuditChainEvent {
  id: string;
  seq: number;
  eventType: string;
  actorPersona: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  canonicalText: string;
  previousHash: string;
  eventHash: string;
}

export interface ChainVerificationResult {
  valid: boolean;
  checkedCount: number;
  firstBrokenSeq: number | null;
  firstBrokenId: string | null;
  reason: string | null;
}

export function verifyAuditChain(events: AuditChainEvent[]): ChainVerificationResult {
  const ordered = [...events].sort((a, b) => a.seq - b.seq);
  let expectedPrev = 'GENESIS';

  for (const ev of ordered) {
    if (ev.previousHash !== expectedPrev) {
      return {
        valid: false,
        checkedCount: ordered.length,
        firstBrokenSeq: ev.seq,
        firstBrokenId: ev.id,
        reason: `Event #${ev.seq} (${ev.id}) previousHash mismatch: expected ${expectedPrev.slice(0, 12)}..., got ${ev.previousHash.slice(0, 12)}...`,
      };
    }
    const recomputed = computeAuditEventHash(ev.previousHash, ev.canonicalText);
    if (ev.eventHash !== recomputed) {
      return {
        valid: false,
        checkedCount: ordered.length,
        firstBrokenSeq: ev.seq,
        firstBrokenId: ev.id,
        reason: `Event #${ev.seq} (${ev.id}) hash mismatch: stored ${ev.eventHash.slice(0, 12)}..., recomputed ${recomputed.slice(0, 12)}...`,
      };
    }
    expectedPrev = ev.eventHash;
  }

  return {
    valid: true,
    checkedCount: ordered.length,
    firstBrokenSeq: null,
    firstBrokenId: null,
    reason: null,
  };
}
