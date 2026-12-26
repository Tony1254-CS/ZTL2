import { advanceWorkspaceClock } from '@/lib/domain';
import { runMutationRoute } from '@/lib/api-helpers';

export const preferredRegion = 'sin1';

export async function POST(req: Request) {
  return runMutationRoute(req, '/api/clock', (body, state, persona) => {
    const days = Number(body.days ?? 0);
    return advanceWorkspaceClock(state, persona, days);
  });
}
