import { NextResponse } from 'next/server';
import { getAdminAuth, getAdminDb } from './firebase-admin';
import { UserProfileSchema, type Role, type UserProfile } from './schemas';

export type AuthSuccess = {
  ok: true;
  uid: string;
  email: string;
  profile: UserProfile;
};

export type AuthFailure = {
  ok: false;
  response: NextResponse;
};

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim();
}

export async function requireAuth(
  request: Request,
  allowedRoles?: Role[],
): Promise<AuthSuccess | AuthFailure> {
  const token = extractBearerToken(request);
  if (!token) {
    return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }

  let uid: string;
  let email = '';
  try {
    const decoded = await getAdminAuth().verifyIdToken(token, true);
    uid = decoded.uid;
    email = decoded.email ?? '';
  } catch {
    return { ok: false, response: NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 }) };
  }

  const snap = await getAdminDb().collection('users').doc(uid).get();
  if (!snap.exists) {
    return { ok: false, response: NextResponse.json({ error: 'User profile not found' }, { status: 403 }) };
  }

  const parsed = UserProfileSchema.safeParse(snap.data());
  if (!parsed.success) {
    return { ok: false, response: NextResponse.json({ error: 'Invalid user profile' }, { status: 403 }) };
  }

  if (allowedRoles && !allowedRoles.includes(parsed.data.role)) {
    return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  }

  return { ok: true, uid, email: email || parsed.data.email, profile: parsed.data };
}
