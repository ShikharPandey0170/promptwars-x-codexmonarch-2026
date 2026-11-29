import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-server';

export async function GET(request: Request) {
  const authResult = await requireAuth(request);
  if (!authResult.ok) return authResult.response;

  return NextResponse.json({ user: authResult.profile });
}
