import { acceptFindingOrAll } from '@/lib/domain';
import { runMutationRoute } from '@/lib/api-helpers';
import { Grade } from '@/lib/engine';

export const preferredRegion = 'sin1';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return runMutationRoute(req, `/api/vendors/${id}/findings`, (body, state, persona) => {
    const findingIds = Array.isArray(body.findingIds)
      ? body.findingIds.map(String)
      : state.findings.filter((f) => f.vendorId === id && f.status === 'pending').map((f) => f.id);
    const assessment = acceptFindingOrAll(state, persona, {
      vendorId: id,
      findingIds,
      overrideGrade: typeof body.overrideGrade === 'string' ? (body.overrideGrade as Grade) : undefined,
      reason: typeof body.reason === 'string' ? body.reason : undefined,
    });
    return { assessment, acceptedCount: findingIds.length };
  });
}
