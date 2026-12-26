import { runVendorOrchestrator } from '@/lib/ai-orchestrator';
import { runMutationRoute } from '@/lib/api-helpers';

export const preferredRegion = 'sin1';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return runMutationRoute(req, `/api/vendors/${id}/agents`, async (body, state, persona) => {
    return runVendorOrchestrator(state, persona, id, String(body.triggerType ?? 'manual_run'));
  });
}
