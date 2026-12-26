import type { Metadata } from 'next';
import { Workbench } from '@/components/Workbench';
import { loadWorkspaceState, resolveSessionContext } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Requester Demo — Countersign',
};

export default async function DemoUserPage() {
  const ctx = await resolveSessionContext(undefined, 'requester');
  const state = await loadWorkspaceState(ctx.workspaceId);

  return (
    <Workbench
      initialState={state}
      initialPersona="requester"
      initialIsSeed={ctx.isSeedReadOnly}
      initialTab="requests"
    />
  );
}
