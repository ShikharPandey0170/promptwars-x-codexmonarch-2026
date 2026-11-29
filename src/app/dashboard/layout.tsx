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
  const [mobileOpen, setMobileOpen] = useState(false);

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

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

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
    ...(profile?.role === 'ADMIN' ? [{ href: '/dashboard/admin', label: 'Admin Queue', isAdmin: true }] : []),
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 text-base font-bold tracking-tight text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#3730A3] focus:ring-offset-2 rounded-md"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1E293B] text-white">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v6c0 5-3.5 8.5-7 9.5-3.5-1-7-4.5-7-9.5V6l7-3z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12l2 2 3.5-3.5" />
                </svg>
              </span>
              <span>TrustOffer</span>
            </Link>

            <nav aria-label="Dashboard navigation" className="hidden items-center gap-1 lg:flex">
              {navLinks.map((item) => {
                const active =
                  item.href === '/dashboard'
                    ? pathname === '/dashboard'
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#3730A3] ${
                      active
                        ? 'bg-[#3730A3] text-white shadow-xs'
                        : item.isAdmin
                          ? 'bg-indigo-50 text-[#3730A3] hover:bg-indigo-100'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {profile && (
              <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-3 pr-1.5 text-xs sm:flex">
                <span className="max-w-[180px] truncate font-medium text-slate-700">
                  {profile.email}
                </span>
                <span className="rounded-full bg-[#1E293B] px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                  {profile.role}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleSignOut}
              className="hidden rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3730A3] sm:inline-flex"
            >
              Sign Out
            </button>

            <button
              type="button"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 lg:hidden"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                {mobileOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {navLinks.map((item) => {
                const active =
                  item.href === '/dashboard'
                    ? pathname === '/dashboard'
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                      active ? 'bg-[#3730A3] text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="truncate text-xs text-slate-600">
                  {profile ? `${profile.email} (${profile.role})` : ''}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  Sign Out
                </button>
              </div>
            </nav>
          </div>
        )}
      </header>
      {children}
    </div>
  );
}
