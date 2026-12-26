import { NextResponse } from 'next/server';
import { LLMS_TXT_CONTENT } from '@/lib/claims';

export async function GET() {
  return new NextResponse(LLMS_TXT_CONTENT, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
}
