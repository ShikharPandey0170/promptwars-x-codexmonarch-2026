'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { getClientAuth } from '@/lib/firebase-client';
import type { UserProfile } from '@/lib/schemas';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    let generation = 0;
    const unsub = onAuthStateChanged(getClientAuth(), async (user) => {
      const currentGen = ++generation;
      if (!user) {
        router.replace('/');
        return;
      }

      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (currentGen === generation) setProfile(data.user ?? null);
      } catch {
        // Individual pages handle detailed error states.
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

  const navLinks = [
    { href: '/dashboard', label: 'Overview' },
    { href: '/dashboard/upload', label: 'Upload Offer' },
    { href: '/dashboard/offers', label: 'My Offers' },
    { href: '/dashboard/reports', label: 'Fraud Reports' },
    { href: '/dashboard/audit', label: 'Audit Ledger' },
    { href: '/blacklist', label: 'Blacklist' },
    ...(profile?.role === 'ADMIN' ? [{ href: '/dashboard/admin', label: 'Admin Queue' }] : []),
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/dashboard" className="text-base font-bold tracking-tight text-slate-900">
              TrustOffer
            </Link>
            <nav aria-label="Dashboard navigation" className="flex flex-wrap items-center gap-1">
              {navLinks.map((item) => {
                const active =
                  item.href === '/dashboard'
                    ? pathname === '/dashboard'
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {profile && (
              <span className="hidden items-center gap-2 sm:inline-flex">
                <span className="font-medium text-slate-700">{profile.displayName}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                  {profile.role}
                </span>
              </span>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}
