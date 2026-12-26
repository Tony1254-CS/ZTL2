import { createOnboardingRequest } from '@/lib/domain';
import { runMutationRoute } from '@/lib/api-helpers';

export const preferredRegion = 'sin1';

export async function POST(req: Request) {
  return runMutationRoute(req, '/api/requests', (body, state, persona) => {
    return createOnboardingRequest(state, persona, {
      name: String(body.name ?? ''),
      service: String(body.service ?? ''),
      description: String(body.description ?? ''),
      annualSpendUsd: Number(body.annualSpendUsd ?? 0),
      hasAi: typeof body.hasAi === 'boolean' ? body.hasAi : undefined,
      highSensitivity: typeof body.highSensitivity === 'boolean' ? body.highSensitivity : undefined,
    });
  });
}
