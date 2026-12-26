import type { Metadata } from 'next';
import { JudgeClient } from '@/components/JudgeClient';
import { POST as runJudge } from '@/app/api/judge/run/route';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Judge & AI Evaluation — Countersign',
};

export default async function JudgePage() {
  const res = await runJudge();
  const initialReport = await res.json();
  return <JudgeClient initialReport={initialReport} />;
}
