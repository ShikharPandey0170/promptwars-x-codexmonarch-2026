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
        const nextUrl =
          pathname && pathname !== '/dashboard'
            ? `/?redirect=${encodeURIComponent(pathname)}`
            : '/';
        router.replace(nextUrl);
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
  }, [router, pathname]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  async function handleSignOut() {
    await signOut(getClientAuth());
    router.replace('/');
  }

  const navLinks = [
    { href: '/dashboard', label: 'Overview' },
    { href: '/dashboard/upload', label: 'Upload offer' },
    { href: '/dashboard/offers', label: 'My offers' },
    { href: '/dashboard/reports', label: 'Fraud reports' },
    { href: '/dashboard/audit', label: 'Audit ledger' },
    { href: '/blacklist', label: 'Blacklist' },
    ...(profile?.role === 'ADMIN' ? [{ href: '/dashboard/admin', label: 'Moderation queue' }] : []),
  ];

  return (
    <div className="min-h-screen bg-[#F7F6F2]">
      <header className="sticky top-0 z-30 border-b border-[#E5E2D9] bg-white print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 rounded focus:outline-none focus:ring-2 focus:ring-[#1B365D]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded bg-[#1B365D] text-white">
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v6c0 5-3.5 8.5-7 9.5-3.5-1-7-4.5-7-9.5V6l7-3z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12l2 2 3.5-3.5" />
                </svg>
              </span>
              <span className="font-serif text-lg font-semibold text-[#14171A]">TrustOffer</span>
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
                    className={`rounded px-2.5 py-1.5 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-[#1B365D] ${
                      active
                        ? 'bg-[#1B365D] text-white'
                        : 'text-[#4A5056] hover:bg-[#F7F6F2] hover:text-[#14171A]'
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
              <div className="hidden items-center gap-2 text-xs sm:flex">
                <span className="max-w-[180px] truncate text-[#4A5056]">{profile.email}</span>
                <span className="rounded border border-[#E5E2D9] bg-[#F7F6F2] px-2 py-0.5 font-mono text-[11px] font-medium text-[#14171A]">
                  {profile.role}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleSignOut}
              className="hidden rounded border border-[#D4CFC4] bg-white px-3 py-1.5 text-xs font-medium text-[#14171A] transition hover:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D] sm:inline-flex"
            >
              Sign out
            </button>

            <button
              type="button"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex items-center justify-center rounded border border-[#D4CFC4] p-1.5 text-[#14171A] lg:hidden"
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
          <div className="border-t border-[#E5E2D9] bg-white px-4 py-3 lg:hidden">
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
                    className={`rounded px-3 py-2 text-sm font-medium ${
                      active ? 'bg-[#1B365D] text-white' : 'text-[#14171A] hover:bg-[#F7F6F2]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <div className="mt-2 flex items-center justify-between border-t border-[#E5E2D9] pt-3">
                <span className="truncate text-xs text-[#4A5056]">
                  {profile ? `${profile.email} (${profile.role})` : ''}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded border border-[#D4CFC4] px-3 py-1.5 text-xs font-medium text-[#14171A]"
                >
                  Sign out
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
