import { NextResponse } from 'next/server';
import { computeRenewalDetails } from '@/lib/engine';
import { loadWorkspaceState, resolveSessionContext } from '@/lib/db';
import { jsonError } from '@/lib/api-helpers';

export const preferredRegion = 'sin1';

export async function GET(req: Request, context: { params: Promise<{ vendorId: string }> }) {
  try {
    const { vendorId } = await context.params;
    const ctx = await resolveSessionContext(req, 'procurement_approver');
    const state = await loadWorkspaceState(ctx.workspaceId);
    const v = state.vendors.find((x) => x.id === vendorId);
    if (!v || !v.renewalDate || v.noticeDays === null || v.upliftPct === null) {
      return NextResponse.json({ ok: false, error: 'Renewal schedule not found.' }, { status: 404 });
    }
    const ren = computeRenewalDetails(
      state.workspace.asOf,
      v.renewalDate,
      v.noticeDays,
      v.annualSpendUsd,
      v.upliftPct
    );
    const dtStart = ren.noticeDeadline.replace(/-/g, '');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Countersign//Renewal Radar//EN',
      'BEGIN:VEVENT',
      `UID:countersign-${v.id}-${dtStart}@meridiandelta.example`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `SUMMARY:Notice Deadline — ${v.name} (${v.id})`,
      `DESCRIPTION:Meridian Delta Bank notice deadline (${v.noticeDays} days before ${v.renewalDate}). Next-year projected spend: $${(ren.nextYearCostUsd / 1000).toFixed(1)}k (${v.upliftPct}% uplift).`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    return new NextResponse(ics, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${v.id}-notice-deadline.ics"`,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
