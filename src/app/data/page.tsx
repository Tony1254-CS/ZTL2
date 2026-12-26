import type { Metadata } from 'next';
import { DataClient } from '@/components/DataClient';
import { getPersistenceInfo, loadWorkspaceState, resolveSessionContext } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Data & Egress Ledger — Countersign',
};

export default async function DataPage() {
  const ctx = await resolveSessionContext(undefined, 'auditor');
  const state = await loadWorkspaceState(ctx.workspaceId);
  return <DataClient initialState={state} persistence={getPersistenceInfo()} />;
}
