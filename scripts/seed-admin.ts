import { getAdminAuth, getAdminDb } from '../src/lib/firebase-admin';

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in environment');
  }

  const auth = getAdminAuth();
  const db = getAdminDb();

  let uid: string;
  try {
    const existing = await auth.getUserByEmail(email);
    const onlyPasswordProvider = existing.providerData.every((p) => p.providerId === 'password');
    if (!onlyPasswordProvider) {
      throw new Error(
        `Refusing to promote ${email} to ADMIN: account has non-password sign-in providers linked.`,
      );
    }
    uid = existing.uid;
    await auth.updateUser(uid, { password, displayName: 'Platform Admin', emailVerified: true });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code !== 'auth/user-not-found') throw err;
    const created = await auth.createUser({
      email,
      password,
      displayName: 'Platform Admin',
      emailVerified: true,
    });
    uid = created.uid;
  }

  await auth.setCustomUserClaims(uid, { role: 'ADMIN' });
  await db.collection('users').doc(uid).set(
    {
      uid,
      email,
      displayName: 'Platform Admin',
      role: 'ADMIN',
      createdAt: new Date().toISOString(),
    },
    { merge: true },
  );

  console.log(`ADMIN seeded successfully: ${email} (uid=${uid})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
