import { ingestVendorDocument, loadV01D5Package } from '@/lib/domain';
import { runMutationRoute } from '@/lib/api-helpers';
import { DataClassification } from '@/lib/seed-data';

export const preferredRegion = 'sin1';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return runMutationRoute(req, `/api/vendors/${id}/documents`, (body, state, persona) => {
    if (body.action === 'load_d5' && id === 'V01') {
      return loadV01D5Package(state, persona);
    }
    return ingestVendorDocument(state, persona, {
      vendorId: id,
      title: String(body.title ?? 'Uploaded Document'),
      docType: (body.docType as 'questionnaire' | 'assurance' | 'contract' | 'subprocessor' | 'remediation') ?? 'assurance',
      classification: (body.classification as DataClassification) ?? 'Internal',
      content: String(body.content ?? ''),
      validFrom: typeof body.validFrom === 'string' ? body.validFrom : null,
      validTo: typeof body.validTo === 'string' ? body.validTo : null,
    });
  });
}
