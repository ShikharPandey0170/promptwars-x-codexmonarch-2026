'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { getClientAuth } from '@/lib/firebase-client';
import type { UserProfile } from '@/lib/schemas';

const ROLE_COPY: Record<UserProfile['role'], { title: string; summary: string }> = {
  CANDIDATE: {
    title: 'My Offer Letters & Consent Controls',
    summary: 'Upload offer letters for AI verification and manage who can view your compensation.',
  },
  HR: {
    title: 'Verify Shared Offers & Candidate Submissions',
    summary: 'Upload company offers, request consent-gated compensation access, and view verified records.',
  },
  ADMIN: {
    title: 'Fraud Reports & Blacklist Moderation',
    summary: 'Review evidence-backed fraud reports, manage the public blacklist, and inspect audit logs.',
  },
};

export default function DashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let generation = 0;
    const auth = getClientAuth();
    const unsub = onAuthStateChanged(auth, async (user) => {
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
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || 'Failed to load profile');
        }
        const data = await res.json();
        if (currentGen === generation) setProfile(data.user);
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

  async function handleSignOut() {
    await signOut(getClientAuth());
    router.replace('/');
  }

  if (loading) {
    return (
      <main className="mx-auto flex min-h-screen max-w-4xl items-center justify-center px-4">
        <p className="text-sm text-slate-500">Loading your workspace...</p>
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 text-center">
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error || 'Profile unavailable'}
        </p>
        <button
          onClick={handleSignOut}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          Back to Sign In
        </button>
      </main>
    );
  }

  const panel = ROLE_COPY[profile.role];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="font-bold text-slate-900">TrustOffer</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {profile.role}
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-slate-600">
              {profile.displayName} ({profile.email})
            </span>
            <button
              onClick={handleSignOut}
              className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h1 className="text-xl font-semibold text-slate-900">{panel.title}</h1>
          <p className="mt-2 text-sm text-slate-600">{panel.summary}</p>
          {profile.companyName && (
            <p className="mt-3 text-xs font-medium text-slate-500">
              Company: {profile.companyName}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            {profile.role !== 'ADMIN' && (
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
            {profile.role === 'ADMIN' && (
              <Link
                href="/dashboard/admin"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Moderation Queue
              </Link>
            )}
            <Link
              href="/dashboard/reports"
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Fraud Reports
            </Link>
            <Link
              href="/blacklist"
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Public Blacklist
            </Link>
            <Link
              href="/dashboard/audit"
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Audit Log
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
