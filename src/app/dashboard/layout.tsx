'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { BrandMark } from '@/components/BrandMark';
import { DashboardSidebar } from '@/components/DashboardSidebar';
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

  async function handleSignOut() {
    await signOut(getClientAuth());
    router.replace('/');
  }

  return (
    <div className="flex min-h-screen bg-[#F7F6F2]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-[#1B365D] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      <DashboardSidebar
        profile={profile}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onSignOut={handleSignOut}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-[#E5E2D9] bg-white px-4 py-3 lg:hidden print:hidden">
          <BrandMark href="/dashboard" />
          <button
            type="button"
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(true)}
            className="rounded border border-[#D4CFC4] p-1.5 text-[#14171A]"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </header>

        <div id="main-content" className="flex-1">{children}</div>
      </div>
    </div>
  );
}
