import { saveQuestionnaireAnswer } from '@/lib/domain';
import { runMutationRoute } from '@/lib/api-helpers';
import { QuestionId } from '@/lib/engine';

export const preferredRegion = 'sin1';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return runMutationRoute(req, `/api/vendors/${id}/questionnaire`, (body, state, persona) => {
    saveQuestionnaireAnswer(state, persona, {
      vendorId: id,
      questionId: String(body.questionId) as QuestionId,
      vendorClaim: String(body.vendorClaim ?? ''),
      notes: String(body.notes ?? ''),
      applicable: typeof body.applicable === 'boolean' ? body.applicable : undefined,
    });
    return { saved: true };
  });
}
