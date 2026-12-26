import type { Metadata } from 'next';
import { AdminConsole } from '@/components/AdminConsole';
import { loadWorkspaceState, resolveSessionContext } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin Demo — Countersign',
};

export default async function DemoAdminPage() {
  const ctx = await resolveSessionContext(undefined, 'admin');
  const state = await loadWorkspaceState(ctx.workspaceId);

  return (
    <AdminConsole
      initialState={state}
      initialPersona="admin"
      initialIsSeed={ctx.isSeedReadOnly}
    />
  );
}
