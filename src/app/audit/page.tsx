import type { Metadata } from 'next';
import { AuditClient } from '@/components/AuditClient';
import { loadWorkspaceState, resolveSessionContext } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Audit & Receipt Lab — Countersign',
};

export default async function AuditPage() {
  const ctx = await resolveSessionContext(undefined, 'auditor');
  const state = await loadWorkspaceState(ctx.workspaceId);
  return <AuditClient initialState={state} />;
}
