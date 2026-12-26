import { appendAuditEvent, assertPersonaPermission, DomainActionError } from '@/lib/domain';
import { runMutationRoute } from '@/lib/api-helpers';

export const preferredRegion = 'sin1';

export async function POST(req: Request) {
  return runMutationRoute(req, '/api/admin', (body, state, persona) => {
    const action = String(body.action ?? '');

    if (action === 'toggle_ai') {
      assertPersonaPermission(state, persona, 'manage_ai', 'workspace', state.workspace.id);
      state.workspace.aiEnabled = Boolean(body.enabled);
      appendAuditEvent(state, {
        eventType: 'AI_KILL_SWITCH_TOGGLED',
        actorPersona: persona,
        entityType: 'workspace',
        entityId: state.workspace.id,
        payload: { aiEnabled: state.workspace.aiEnabled },
      });
      return { aiEnabled: state.workspace.aiEnabled };
    }

    if (action === 'toggle_rule') {
      assertPersonaPermission(state, persona, 'manage_policy', 'automation_rule', String(body.ruleId ?? ''));
      const rule = state.automationRules.find((r) => r.id === body.ruleId);
      if (!rule) throw new DomainActionError(404, 'NOT_FOUND', 'Automation rule not found.');
      rule.enabled = !rule.enabled;
      appendAuditEvent(state, {
        eventType: 'AUTOMATION_RULE_TOGGLED',
        actorPersona: persona,
        entityType: 'automation_rule',
        entityId: rule.id,
        payload: { enabled: rule.enabled },
      });
      return { rule };
    }

    if (action === 'approve_memory') {
      assertPersonaPermission(state, persona, 'manage_policy', 'memory', String(body.memoryId ?? ''));
      const mem = state.memoryItems.find((m) => m.id === body.memoryId);
      if (!mem) throw new DomainActionError(404, 'NOT_FOUND', 'Memory item not found.');
      mem.active = true;
      mem.approvedBy = persona;
      appendAuditEvent(state, {
        eventType: 'MEMORY_RULE_APPROVED',
        actorPersona: persona,
        entityType: 'memory_item',
        entityId: mem.id,
        payload: { title: mem.title },
      });
      return { memory: mem };
    }

    if (action === 'edit_memory') {
      assertPersonaPermission(state, persona, 'manage_memory', 'memory', String(body.memoryId ?? ''));
      const mem = state.memoryItems.find((m) => m.id === body.memoryId);
      if (!mem) throw new DomainActionError(404, 'NOT_FOUND', 'Memory item not found.');
      if (typeof body.title === 'string' && body.title.trim()) mem.title = body.title.trim();
      if (typeof body.content === 'string' && body.content.trim()) mem.content = body.content.trim();
      appendAuditEvent(state, {
        eventType: 'MEMORY_EDITED',
        actorPersona: persona,
        entityType: 'memory_item',
        entityId: mem.id,
        payload: { title: mem.title },
      });
      return { memory: mem };
    }

    if (action === 'forget_memory') {
      assertPersonaPermission(state, persona, 'manage_memory', 'memory', String(body.memoryId ?? ''));
      const idx = state.memoryItems.findIndex((m) => m.id === body.memoryId);
      if (idx === -1) throw new DomainActionError(404, 'NOT_FOUND', 'Memory item not found.');
      const [removed] = state.memoryItems.splice(idx, 1);
      appendAuditEvent(state, {
        eventType: 'MEMORY_FORGOTTEN',
        actorPersona: persona,
        entityType: 'memory_item',
        entityId: removed.id,
        payload: { title: removed.title },
      });
      return { forgottenId: removed.id };
    }

    if (action === 'add_memory') {
      assertPersonaPermission(state, persona, 'manage_memory', 'memory', 'new');
      const layer = (body.layer as 'case' | 'vendor' | 'precedent' | 'correction') ?? 'correction';
      const id = `MEM-${Date.now()}`;
      const item = {
        id,
        layer,
        vendorId: typeof body.vendorId === 'string' && body.vendorId ? body.vendorId : null,
        title: String(body.title ?? 'Analyst memory note'),
        content: String(body.content ?? ''),
        sourceQuote: String(body.sourceQuote ?? ''),
        validFrom: state.workspace.asOf,
        validTo: null,
        supersededBy: null,
        active: layer !== 'correction', // correction rules wait for Admin approval
        approvedBy: layer === 'correction' ? null : persona,
        createdAt: new Date().toISOString(),
      };
      state.memoryItems.push(item);
      appendAuditEvent(state, {
        eventType: 'MEMORY_ADDED',
        actorPersona: persona,
        entityType: 'memory_item',
        entityId: id,
        payload: { layer, active: item.active, title: item.title },
      });
      return { memory: item };
    }

    throw new DomainActionError(400, 'INVALID_ACTION', `Unsupported admin action '${action}'.`);
  });
}
