import type { Metadata } from 'next';
import { Workbench, WorkbenchTab } from '@/components/Workbench';
import { VendorSubTab } from '@/components/VendorDetailView';
import { loadWorkspaceState, resolveSessionContext } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Workbench — Countersign',
};

export default async function AppPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; vendor?: string; sub?: string; case?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await resolveSessionContext(undefined, 'risk_analyst');
  const state = await loadWorkspaceState(ctx.workspaceId);

  const validTabs: WorkbenchTab[] = [
    'portfolio',
    'requests',
    'vendors',
    'contracts',
    'renewals',
    'blast',
    'sourcing',
    'analytics',
    'copilot',
    'memory',
  ];
  const initialTab: WorkbenchTab =
    sp.case === '90s'
      ? 'vendors'
      : validTabs.includes(sp.tab as WorkbenchTab)
        ? (sp.tab as WorkbenchTab)
        : 'portfolio';

  const initialVendorId = sp.vendor || 'V01';
  const initialSubTab: VendorSubTab =
    sp.case === '90s'
      ? 'crosscheck'
      : ((sp.sub as VendorSubTab) || 'overview');

  return (
    <Workbench
      initialState={state}
      initialPersona={ctx.persona}
      initialIsSeed={ctx.isSeedReadOnly}
      initialTab={initialTab}
      initialVendorId={initialVendorId}
      initialSubTab={initialSubTab}
      show90sGuide={sp.case === '90s'}
    />
  );
}
