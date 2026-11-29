import { createHash } from 'node:crypto';
import { getAdminAuth, getAdminDb } from '../src/lib/firebase-admin';
import { computeOfferFingerprint, scoreOfferRisk } from '../src/lib/risk-engine';

async function upsertDemoUser(params: {
  email: string;
  password: string;
  displayName: string;
  role: 'CANDIDATE' | 'HR' | 'ADMIN';
  companyName?: string;
}): Promise<string> {
  const auth = getAdminAuth();
  const db = getAdminDb();

  let uid: string;
  try {
    const existing = await auth.getUserByEmail(params.email);
    const onlyPassword = existing.providerData.every((p) => p.providerId === 'password');
    if (!onlyPassword) {
      throw new Error(`Refusing to update ${params.email}: non-password provider linked.`);
    }
    uid = existing.uid;
    await auth.updateUser(uid, {
      password: params.password,
      displayName: params.displayName,
      emailVerified: true,
    });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code !== 'auth/user-not-found') throw err;
    const created = await auth.createUser({
      email: params.email,
      password: params.password,
      displayName: params.displayName,
      emailVerified: true,
    });
    uid = created.uid;
  }

  await auth.setCustomUserClaims(uid, { role: params.role });
  await db
    .collection('users')
    .doc(uid)
    .set(
      {
        uid,
        email: params.email,
        displayName: params.displayName,
        role: params.role,
        ...(params.companyName ? { companyName: params.companyName } : {}),
        createdAt: new Date().toISOString(),
      },
      { merge: true },
    );

  return uid;
}

async function main() {
  const db = getAdminDb();
  const now = new Date();
  const isoNow = now.toISOString();
  const expiresAt = new Date(now.getTime() + 72 * 3_600_000).toISOString();

  const candidateEmail = 'candidate.demo@trustoffer.local';
  const hrEmail = 'hr.demo@trustoffer.local';
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@promptwars.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'AdminPassword123!';

  const [candidateUid, hrUid, adminUid] = await Promise.all([
    upsertDemoUser({
      email: candidateEmail,
      password: 'DemoPass123!',
      displayName: 'Aarav Mehta (Demo Candidate)',
      role: 'CANDIDATE',
    }),
    upsertDemoUser({
      email: hrEmail,
      password: 'DemoPass123!',
      displayName: 'Priya Nair (Demo HR)',
      role: 'HR',
      companyName: 'Stripe',
    }),
    upsertDemoUser({
      email: adminEmail,
      password: adminPassword,
      displayName: 'Platform Moderator',
      role: 'ADMIN',
    }),
  ]);

  // 1. Verified Blacklist Entry
  const blacklistId = 'demo-blacklist-cybertech';
  const blacklistEntry = {
    entryId: blacklistId,
    companyName: 'CyberTech Staffing Pvt Ltd',
    normalizedCompany: 'cybertech staffing pvt ltd',
    domain: 'cybertech-jobs.com',
    reason: 'SECURITY_DEPOSIT_FEE: Verified multiple candidate reports requesting onboarding fees.',
    evidenceCount: 3,
    sourceReportIds: ['demo-seed-verified-1', 'demo-seed-verified-2', 'demo-seed-verified-3'],
    addedByUid: adminUid,
    createdAt: isoNow,
    updatedAt: isoNow,
  };

  // 2. Offer A: Verified Genuine Offer (Stripe)
  const genuineComp = { ctc: 145000, currency: 'USD', joiningDate: '2026-07-01' };
  const genuineFp = computeOfferFingerprint({
    company: 'Stripe',
    role: 'Software Engineer',
    candidateName: 'Aarav Mehta',
    ...genuineComp,
  });
  const genuineHash = createHash('sha256').update('demo-genuine-stripe-pdf').digest('hex');
  const genuineRisk = scoreOfferRisk({
    company: 'Stripe',
    ctc: genuineComp.ctc,
    currency: genuineComp.currency,
    location: 'Bengaluru / Remote',
    hrName: 'Priya Nair',
    hrEmail: 'priya.nair@stripe.com',
    redFlags: [],
    blacklistEntries: [blacklistEntry],
  });

  // 3. Offer B: High-Risk Scam Offer (Apex Global Solutions)
  const scamComp = { ctc: 2400000, currency: 'INR', joiningDate: '2026-06-15' };
  const scamFp = computeOfferFingerprint({
    company: 'Apex Global Solutions',
    role: 'Cloud Associate',
    candidateName: 'Aarav Mehta',
    ...scamComp,
  });
  const scamHash = createHash('sha256').update('demo-scam-apex-pdf').digest('hex');
  const scamRedFlags = [
    'Requests ₹4,500 refundable security deposit for laptop dispatch',
    'Uses personal Gmail contact (hr.apex.careers@gmail.com) for corporate offer',
    'Urgency pressure: must pay within 24 hours to retain offer',
  ];
  const scamRisk = scoreOfferRisk({
    company: 'Apex Global Solutions',
    ctc: scamComp.ctc,
    currency: scamComp.currency,
    location: 'Mumbai',
    hrName: 'Rahul Sharma',
    hrEmail: 'hr.apex.careers@gmail.com',
    redFlags: scamRedFlags,
    blacklistEntries: [blacklistEntry],
  });

  // 4. Offer C: Duplicate Offer (FIELD_FINGERPRINT_MATCH to Offer A)
  const dupHash = createHash('sha256').update('demo-duplicate-stripe-reupload').digest('hex');

  const batch = db.batch();

  batch.set(db.collection('blacklist').doc(blacklistId), blacklistEntry);

  const genuineRef = db.collection('offers').doc('demo-offer-genuine');
  batch.set(genuineRef, {
    offerId: 'demo-offer-genuine',
    company: 'Stripe',
    role: 'Software Engineer',
    candidateName: 'Aarav Mehta',
    location: 'Bengaluru / Remote',
    hrName: 'Priya Nair',
    hrEmail: 'priya.nair@stripe.com',
    fileName: 'stripe-offer-2026.pdf',
    mimeType: 'application/pdf',
    fileHash: genuineHash,
    fingerprint: genuineFp,
    redFlags: [],
    ...genuineRisk,
    duplicateStatus: 'UNIQUE',
    duplicateOfferIds: [],
    ownerUid: candidateUid,
    uploadedByUid: candidateUid,
    uploadedByRole: 'CANDIDATE',
    status: 'VERIFIED',
    createdAt: isoNow,
  });
  batch.set(genuineRef.collection('private').doc('compensation'), genuineComp);

  const scamRef = db.collection('offers').doc('demo-offer-scam');
  batch.set(scamRef, {
    offerId: 'demo-offer-scam',
    company: 'Apex Global Solutions',
    role: 'Cloud Associate',
    candidateName: 'Aarav Mehta',
    location: 'Mumbai',
    hrName: 'Rahul Sharma',
    hrEmail: 'hr.apex.careers@gmail.com',
    fileName: 'apex-offer-letter.pdf',
    mimeType: 'application/pdf',
    fileHash: scamHash,
    fingerprint: scamFp,
    redFlags: scamRedFlags,
    ...scamRisk,
    duplicateStatus: 'UNIQUE',
    duplicateOfferIds: [],
    ownerUid: candidateUid,
    uploadedByUid: candidateUid,
    uploadedByRole: 'CANDIDATE',
    status: 'FLAGGED',
    createdAt: isoNow,
  });
  batch.set(scamRef.collection('private').doc('compensation'), scamComp);

  const dupRef = db.collection('offers').doc('demo-offer-duplicate');
  batch.set(dupRef, {
    offerId: 'demo-offer-duplicate',
    company: 'Stripe',
    role: 'Software Engineer',
    candidateName: 'Aarav Mehta',
    location: 'Bengaluru / Remote',
    hrName: 'Priya Nair',
    hrEmail: 'priya.nair@stripe.com',
    fileName: 'stripe-offer-copy.png',
    mimeType: 'image/png',
    fileHash: dupHash,
    fingerprint: genuineFp,
    redFlags: [],
    ...genuineRisk,
    duplicateStatus: 'FIELD_FINGERPRINT_MATCH',
    duplicateOfferIds: ['demo-offer-genuine'],
    ownerUid: candidateUid,
    uploadedByUid: candidateUid,
    uploadedByRole: 'CANDIDATE',
    status: 'FLAGGED',
    createdAt: isoNow,
  });
  batch.set(dupRef.collection('private').doc('compensation'), genuineComp);

  // Hash & Fingerprint indexes
  batch.set(db.collection('offerHashes').doc(genuineHash), { offerIds: ['demo-offer-genuine'] });
  batch.set(db.collection('offerHashes').doc(scamHash), { offerIds: ['demo-offer-scam'] });
  batch.set(db.collection('offerHashes').doc(dupHash), { offerIds: ['demo-offer-duplicate'] });
  batch.set(db.collection('offerFingerprints').doc(genuineFp), {
    offerIds: ['demo-offer-genuine', 'demo-offer-duplicate'],
  });
  batch.set(db.collection('offerFingerprints').doc(scamFp), { offerIds: ['demo-offer-scam'] });

  // Active Consent Grant for HR Verifier on Genuine Offer
  batch.set(db.collection('consentGrants').doc('demo-grant-hr'), {
    grantId: 'demo-grant-hr',
    offerId: 'demo-offer-genuine',
    ownerUid: candidateUid,
    recipientEmail: hrEmail,
    recipientUid: hrUid,
    scope: 'COMPENSATION',
    expiresAt,
    revokedAt: null,
    createdAt: isoNow,
  });

  // Pending Fraud Report on Scam Offer for Admin live demo
  batch.set(db.collection('fraudReports').doc('demo-report-scam'), {
    reportId: 'demo-report-scam',
    offerId: 'demo-offer-scam',
    evidenceOfferSnapshot: {
      offerId: 'demo-offer-scam',
      fileHash: scamHash,
      riskScore: scamRisk.riskScore,
      verdict: scamRisk.verdict,
    },
    companyName: 'Apex Global Solutions',
    normalizedCompany: 'apex global solutions',
    hrEmail: 'hr.apex.careers@gmail.com',
    hrDomain: 'gmail.com',
    reporterUid: candidateUid,
    reasonCategory: 'SECURITY_DEPOSIT_FEE',
    description:
      'Recruiter demanded ₹4,500 refundable laptop security deposit via UPI before issuing onboarding portal access.',
    evidenceSummary:
      'AI-extracted red flags + Gmail recruiter contact + offer SHA-256 snapshot attached.',
    status: 'PENDING',
    adminNotes: null,
    reviewedByUid: null,
    reviewedAt: null,
    createdAt: isoNow,
  });

  // Rich Audit Logs
  const demoLogs = [
    {
      logId: 'demo-log-1',
      action: 'OFFER_UPLOADED',
      actorUid: candidateUid,
      actorRole: 'CANDIDATE',
      targetType: 'OFFER',
      targetId: 'demo-offer-genuine',
      createdAt: isoNow,
    },
    {
      logId: 'demo-log-2',
      action: 'CONSENT_GRANTED',
      actorUid: candidateUid,
      actorRole: 'CANDIDATE',
      targetType: 'OFFER',
      targetId: 'demo-offer-genuine',
      metadata: { grantId: 'demo-grant-hr', recipientEmail: hrEmail, expiresAt },
      createdAt: isoNow,
    },
    {
      logId: 'demo-log-3',
      action: 'RISK_SCORED',
      actorUid: candidateUid,
      actorRole: 'CANDIDATE',
      targetType: 'OFFER',
      targetId: 'demo-offer-scam',
      metadata: { riskScore: scamRisk.riskScore, riskLevel: scamRisk.riskLevel },
      createdAt: isoNow,
    },
    {
      logId: 'demo-log-4',
      action: 'DUPLICATE_DETECTED',
      actorUid: candidateUid,
      actorRole: 'CANDIDATE',
      targetType: 'OFFER',
      targetId: 'demo-offer-duplicate',
      metadata: { duplicateStatus: 'FIELD_FINGERPRINT_MATCH', matchCount: 1 },
      createdAt: isoNow,
    },
    {
      logId: 'demo-log-5',
      action: 'FRAUD_REPORT_SUBMITTED',
      actorUid: candidateUid,
      actorRole: 'CANDIDATE',
      targetType: 'FRAUD_REPORT',
      targetId: 'demo-report-scam',
      metadata: { companyName: 'Apex Global Solutions', reasonCategory: 'SECURITY_DEPOSIT_FEE' },
      createdAt: isoNow,
    },
  ];

  for (const log of demoLogs) {
    batch.set(db.collection('auditLogs').doc(log.logId), log);
  }

  await batch.commit();

  console.log('Demo seed completed:');
  console.log(`- Candidate: ${candidateEmail} (uid=${candidateUid})`);
  console.log(`- HR:        ${hrEmail} (uid=${hrUid})`);
  console.log(`- Admin:     ${adminEmail} (uid=${adminUid})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
