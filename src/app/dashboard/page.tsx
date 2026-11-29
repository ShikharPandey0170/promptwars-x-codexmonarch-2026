'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { getClientAuth } from '@/lib/firebase-client';
import type { UserProfile } from '@/lib/schemas';

const ROLE_COPY: Record<UserProfile['role'], { title: string; summary: string }> = {
  CANDIDATE: {
    title: 'Candidate Verification Workspace',
    summary:
      'Upload offer letters for Gemini extraction, inspect explainable risk scores, and grant time-limited compensation consent.',
  },
  HR: {
    title: 'HR & Recruiter Workspace',
    summary:
      'Verify company offers, inspect consent-shared compensation records, and flag fraudulent impersonations.',
  },
  ADMIN: {
    title: 'Platform Moderation Workspace',
    summary:
      'Review evidence-backed fraud reports, maintain the public blacklist, and audit platform activity.',
  },
};

export default function DashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState({ offers: 0, flagged: 0, reports: 0 });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let generation = 0;
    const unsub = onAuthStateChanged(getClientAuth(), async (user) => {
      const currentGen = ++generation;
      if (!user) {
        router.replace('/');
        return;
      }

      setError(null);
      setProfile(null);
      setLoading(true);

      try {
        const token = await user.getIdToken();
        const headers = { Authorization: `Bearer ${token}` };
        const [meRes, offersRes, reportsRes] = await Promise.all([
          fetch('/api/auth/me', { headers }),
          fetch('/api/offers', { headers }),
          fetch('/api/reports', { headers }),
        ]);

        if (!meRes.ok) {
          const body = await meRes.json().catch(() => ({}));
          throw new Error(body.error || 'Failed to load profile');
        }

        const meData = await meRes.json();
        const offersData = offersRes.ok ? await offersRes.json() : { offers: [] };
        const reportsData = reportsRes.ok ? await reportsRes.json() : { reports: [] };

        if (currentGen !== generation) return;

        const offerList = Array.isArray(offersData.offers) ? offersData.offers : [];
        const reportList = Array.isArray(reportsData.reports) ? reportsData.reports : [];

        setProfile(meData.user);
        setStats({
          offers: offerList.length,
          flagged: offerList.filter((o: { status?: string }) => o.status === 'FLAGGED').length,
          reports: reportList.length,
        });
      } catch (err) {
        if (currentGen === generation) {
          setError(err instanceof Error ? err.message : 'Unable to load dashboard');
        }
      } finally {
        if (currentGen === generation) setLoading(false);
      }
    });

    return () => {
      generation++;
      unsub();
    };
  }, [router]);

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-slate-600">
        Loading workspace...
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="mx-auto max-w-md px-4 py-12 text-center">
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error || 'Profile unavailable'}
        </p>
      </main>
    );
  }

  const panel = ROLE_COPY[profile.role];

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{panel.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">{panel.summary}</p>
        {profile.companyName && (
          <p className="mt-2 text-xs font-medium text-slate-500">
            Organization: {profile.companyName}
          </p>
        )}

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-medium text-slate-500">My Offers</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{stats.offers}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-medium text-slate-500">Flagged / Duplicate</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-amber-700">{stats.flagged}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-medium text-slate-500">
              {profile.role === 'ADMIN' ? 'Total Reports' : 'My Fraud Reports'}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{stats.reports}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {profile.role === 'ADMIN' ? (
            <Link
              href="/dashboard/admin"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Open Moderation Queue
            </Link>
          ) : (
            <>
              <Link
                href="/dashboard/upload"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Upload Offer Letter
              </Link>
              <Link
                href="/dashboard/offers"
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                View My Offers
              </Link>
            </>
          )}
          <Link
            href="/dashboard/reports"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Fraud Reports
          </Link>
          <Link
            href="/dashboard/audit"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Audit Ledger
          </Link>
          <Link
            href="/blacklist"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Public Blacklist
          </Link>
        </div>
      </section>
    </main>
  );
}
