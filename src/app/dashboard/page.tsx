'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { getClientAuth } from '@/lib/firebase-client';
import type { UserProfile } from '@/lib/schemas';

type AuditItem = {
  logId: string;
  action: string;
  targetId?: string;
  createdAt: string;
};

const ROLE_COPY: Record<UserProfile['role'], { title: string; summary: string }> = {
  CANDIDATE: {
    title: 'Candidate Verification Workspace',
    summary:
      'Upload offer letters for Gemini extraction, inspect explainable risk scores, and manage time-limited compensation consent.',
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
  const [recentLogs, setRecentLogs] = useState<AuditItem[]>([]);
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
        const [meRes, offersRes, reportsRes, logsRes] = await Promise.all([
          fetch('/api/auth/me', { headers }),
          fetch('/api/offers', { headers }),
          fetch('/api/reports', { headers }),
          fetch('/api/audit-logs', { headers }),
        ]);

        if (!meRes.ok) {
          const body = await meRes.json().catch(() => ({}));
          throw new Error(body.error || 'Failed to load profile');
        }

        const meData = await meRes.json();
        const offersData = offersRes.ok ? await offersRes.json() : { offers: [] };
        const reportsData = reportsRes.ok ? await reportsRes.json() : { reports: [] };
        const logsData = logsRes.ok ? await logsRes.json() : { logs: [] };

        if (currentGen !== generation) return;

        const offerList = Array.isArray(offersData.offers) ? offersData.offers : [];
        const reportList = Array.isArray(reportsData.reports) ? reportsData.reports : [];
        const logList = Array.isArray(logsData.logs) ? logsData.logs : [];

        setProfile(meData.user);
        setStats({
          offers: offerList.length,
          flagged: offerList.filter((o: { status?: string }) => o.status === 'FLAGGED').length,
          reports: reportList.length,
        });
        setRecentLogs(logList.slice(0, 5));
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
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="mx-auto max-w-md px-4 py-12 text-center">
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error || 'Profile unavailable'}
        </p>
      </main>
    );
  }

  const panel = ROLE_COPY[profile.role];

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              {panel.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
              {panel.summary}
            </p>
            {profile.companyName && (
              <p className="mt-2 font-mono text-xs text-slate-500">
                Organization: {profile.companyName}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2.5">
            {profile.role === 'ADMIN' ? (
              <Link
                href="/dashboard/admin"
                className="rounded-lg bg-[#3730A3] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-900"
              >
                Open Moderation Queue
              </Link>
            ) : (
              <Link
                href="/dashboard/upload"
                className="rounded-lg bg-[#3730A3] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-900"
              >
                Upload Offer Letter
              </Link>
            )}
            <Link
              href="/dashboard/offers"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              My Offers
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">My Offers</p>
            <p className="mt-1.5 font-mono text-3xl font-bold tabular-nums text-[#0F172A]">
              {stats.offers}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </span>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Flagged / Duplicate
            </p>
            <p className="mt-1.5 font-mono text-3xl font-bold tabular-nums text-amber-700">
              {stats.flagged}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86l-7.4 12.82A2 2 0 004.62 19.5h14.76a2 2 0 001.73-2.82L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
          </span>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {profile.role === 'ADMIN' ? 'Total Reports' : 'Fraud Reports'}
            </p>
            <p className="mt-1.5 font-mono text-3xl font-bold tabular-nums text-[#0F172A]">
              {stats.reports}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-[#3730A3]">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2z" />
            </svg>
          </span>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#0F172A]">Recent Audit Activity</h2>
            <Link href="/dashboard/audit" className="text-xs font-semibold text-[#3730A3] hover:underline">
              View Full Ledger →
            </Link>
          </div>
          {recentLogs.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No audit events yet. Upload an offer or submit a report to begin.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 text-sm">
              {recentLogs.map((log) => (
                <li key={log.logId} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="font-mono text-xs font-semibold text-[#0F172A]">{log.action}</span>
                  <span className="font-mono text-xs tabular-nums text-slate-500">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <h2 className="text-base font-semibold text-[#0F172A]">Quick Actions</h2>
          <div className="grid gap-2.5">
            <Link
              href="/dashboard/upload"
              className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-[#3730A3] hover:bg-indigo-50/40"
            >
              <span>Extract &amp; Verify New Offer</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link
              href="/dashboard/reports"
              className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-[#3730A3] hover:bg-indigo-50/40"
            >
              <span>Report Suspicious Recruiter</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link
              href="/blacklist"
              className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-[#3730A3] hover:bg-indigo-50/40"
            >
              <span>Search Public Fraud Blacklist</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
