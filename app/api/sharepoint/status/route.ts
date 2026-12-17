import { NextResponse } from 'next/server';
import { getSharePointConfigStatus } from '@/lib/sharepoint/config';

export async function GET() {
  const status = getSharePointConfigStatus();
  return NextResponse.json(status);
}
