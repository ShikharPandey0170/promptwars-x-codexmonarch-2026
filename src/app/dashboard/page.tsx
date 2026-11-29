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
    title: 'Candidate verification workspace',
    summary:
      'Upload offer letters for Gemini extraction, inspect risk certificates, and control time-bound compensation consent.',
  },
  HR: {
    title: 'HR verification workspace',
    summary:
      'Verify company offers, inspect consent-shared compensation vaults, and report fraudulent impersonations.',
  },
  ADMIN: {
    title: 'Compliance moderation workspace',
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
        setRecentLogs(logList.slice(0, 6));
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
        <div className="h-28 animate-pulse rounded-md border border-[#E5E2D9] bg-white" />
        <div className="h-48 animate-pulse rounded-md border border-[#E5E2D9] bg-white" />
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="mx-auto max-w-md px-4 py-12">
        <p role="alert" className="rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-4 py-3 text-sm text-[#9E2A2B]">
          {error || 'Profile unavailable'}
        </p>
      </main>
    );
  }

  const panel = ROLE_COPY[profile.role];

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <section className="border-b border-[#E5E2D9] pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold tracking-[-0.02em] text-[#14171A]">
              {panel.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#4A5056]">{panel.summary}</p>
            {profile.companyName && (
              <p className="mt-1.5 text-xs text-[#4A5056]">Organization: {profile.companyName}</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2.5">
            {profile.role === 'ADMIN' ? (
              <Link
                href="/dashboard/admin"
                className="rounded bg-[#1B365D] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#142947]"
              >
                Open moderation queue
              </Link>
            ) : (
              <Link
                href="/dashboard/upload"
                className="rounded bg-[#1B365D] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#142947]"
              >
                Upload offer letter
              </Link>
            )}
            <Link
              href="/dashboard/offers"
              className="rounded border border-[#D4CFC4] bg-white px-4 py-2 text-sm font-medium text-[#14171A] transition hover:border-[#1B365D]"
            >
              View my offers
            </Link>
          </div>
        </div>
      </section>

      <section className="grid divide-y divide-[#E5E2D9] rounded-md border border-[#E5E2D9] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-[#4A5056]">Recorded offers</p>
          <p className="mt-1 font-serif text-3xl font-semibold tabular-nums text-[#14171A]">
            {stats.offers}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#4A5056]">Flagged or duplicate</p>
          <p className="mt-1 font-serif text-3xl font-semibold tabular-nums text-[#B45309]">
            {stats.flagged}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#4A5056]">
            {profile.role === 'ADMIN' ? 'Total fraud reports' : 'Submitted fraud reports'}
          </p>
          <p className="mt-1 font-serif text-3xl font-semibold tabular-nums text-[#14171A]">
            {stats.reports}
          </p>
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-12">
        <div className="rounded-md border border-[#E5E2D9] bg-white p-6 lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#E5E2D9] pb-3">
            <h2 className="font-serif text-lg font-semibold text-[#14171A]">Recent audit ledger</h2>
            <Link href="/dashboard/audit" className="text-xs font-medium text-[#1B365D] underline underline-offset-4">
              Full ledger
            </Link>
          </div>
          {recentLogs.length === 0 ? (
            <p className="mt-4 text-sm text-[#4A5056]">
              No audit events recorded yet. Upload an offer or submit a report to begin.
            </p>
          ) : (
            <ul className="divide-y divide-[#E5E2D9] text-sm">
              {recentLogs.map((log) => (
                <li key={log.logId} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="font-mono text-xs font-medium text-[#14171A]">{log.action}</span>
                  <span className="font-mono text-xs tabular-nums text-[#4A5056]">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-md border border-[#E5E2D9] bg-white p-6 lg:col-span-4">
          <h2 className="border-b border-[#E5E2D9] pb-3 font-serif text-lg font-semibold text-[#14171A]">
            Actions
          </h2>
          <div className="mt-3 flex flex-col divide-y divide-[#E5E2D9] text-sm">
            <Link href="/dashboard/upload" className="py-2.5 font-medium text-[#1B365D] hover:underline">
              Verify an offer letter
            </Link>
            <Link href="/dashboard/reports" className="py-2.5 font-medium text-[#1B365D] hover:underline">
              Report a suspicious recruiter
            </Link>
            <Link href="/blacklist" className="py-2.5 font-medium text-[#1B365D] hover:underline">
              Search public fraud blacklist
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
