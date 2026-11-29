import { NextResponse } from 'next/server';
import { extractBearerToken } from '@/lib/auth-server';
import { getAdminAuth, getAdminDb } from '@/lib/firebase-admin';
import { RegisterBodySchema, UserProfileSchema } from '@/lib/schemas';

export async function POST(request: Request) {
  const token = extractBearerToken(request);
  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let uid: string;
  let email: string;
  let tokenRole: unknown;
  try {
    const decoded = await getAdminAuth().verifyIdToken(token, true);
    uid = decoded.uid;
    email = decoded.email ?? '';
    tokenRole = decoded.role;
  } catch {
    return NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 });
  }

  if (!email) {
    return NextResponse.json({ error: 'Verified email is required' }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = RegisterBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const userRef = getAdminDb().collection('users').doc(uid);
  const { displayName, role, companyName } = parsed.data;
  const profile = {
    uid,
    email,
    displayName,
    role,
    ...(role === 'HR' && companyName ? { companyName } : {}),
    createdAt: new Date().toISOString(),
  };

  try {
    await userRef.create(profile);
  } catch (err: unknown) {
    const code = (err as { code?: number | string })?.code;
    if (code !== 6 && code !== 'ALREADY_EXISTS') throw err;

    const existingSnap = await userRef.get();
    const existing = UserProfileSchema.safeParse(existingSnap.data());
    if (!existing.success) {
      return NextResponse.json({ error: 'Profile already exists' }, { status: 409 });
    }

    // Retry claim provisioning from the stored role if a prior attempt wrote the doc but failed before setting claims.
    if (tokenRole !== existing.data.role) {
      await getAdminAuth().setCustomUserClaims(uid, { role: existing.data.role });
      return NextResponse.json({ user: existing.data }, { status: 200 });
    }

    return NextResponse.json({ error: 'Profile already exists' }, { status: 409 });
  }

  // Amendment 2: mirror role into Firebase Auth custom claims for Firestore/Storage rules.
  await getAdminAuth().setCustomUserClaims(uid, { role });

  return NextResponse.json({ user: profile }, { status: 201 });
}
