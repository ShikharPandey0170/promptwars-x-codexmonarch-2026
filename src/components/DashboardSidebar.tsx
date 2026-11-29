'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BrandMark } from './BrandMark';
import type { UserProfile } from '@/lib/schemas';

type NavItem = {
  href: string;
  label: string;
  badge?: string;
  icon: React.ReactNode;
};

export function DashboardSidebar({
  profile,
  mobileOpen,
  onCloseMobile,
  onSignOut,
}: {
  profile: UserProfile | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSignOut: () => void;
}) {
  const pathname = usePathname();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!mobileOpen) {
      if (previousFocusRef.current) {
        previousFocusRef.current.focus();
        previousFocusRef.current = null;
      }
      return;
    }

    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onCloseMobile();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const items: NavItem[] = [
    {
      href: '/dashboard',
      label: 'Overview',
      icon: (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="3" y="3" width="7" height="9" rx="1" />
          <rect x="14" y="3" width="7" height="5" rx="1" />
          <rect x="14" y="12" width="7" height="9" rx="1" />
          <rect x="3" y="16" width="7" height="5" rx="1" />
        </svg>
      ),
    },
    {
      href: '/dashboard/upload',
      label: 'Upload offer',
      icon: (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
        </svg>
      ),
    },
    {
      href: '/dashboard/offers',
      label: 'Offer ledger',
      icon: (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
    },
    {
      href: '/dashboard/reports',
      label: 'Fraud reports',
      icon: (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2z" />
        </svg>
      ),
    },
    {
      href: '/dashboard/audit',
      label: 'Audit ledger',
      icon: (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      href: '/blacklist',
      label: 'Public blacklist',
      icon: (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <circle cx="12" cy="12" r="9" />
          <path strokeLinecap="round" d="M5.6 5.6l12.8 12.8" />
        </svg>
      ),
    },
    ...(profile?.role === 'ADMIN'
      ? [
          {
            href: '/dashboard/admin',
            label: 'Moderation queue',
            badge: 'ADMIN',
            icon: (
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v6c0 5-3.5 8.5-7 9.5-3.5-1-7-4.5-7-9.5V6l7-3z" />
              </svg>
            ),
          },
        ]
      : []),
  ];

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex items-center justify-between border-b border-[#E5E2D9] px-5 py-4">
          <BrandMark href="/dashboard" />
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded p-1 text-[#4A5056] hover:text-[#14171A] lg:hidden"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="space-y-1 p-3">
          {items.map((item) => {
            const active =
              item.href === '/dashboard'
                ? pathname === '/dashboard'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                onClick={onCloseMobile}
                className={`flex items-center justify-between rounded px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-[#1B365D] text-white'
                    : 'text-[#4A5056] hover:bg-[#F7F6F2] hover:text-[#14171A]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      active ? 'bg-white/20 text-white' : 'bg-[#F7F6F2] text-[#1B365D]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#E5E2D9] p-4 pb-12 lg:pb-6">
        {profile && (
          <div className="mb-3 space-y-1">
            <p className="truncate text-xs font-semibold text-[#14171A]">{profile.displayName}</p>
            <p className="truncate font-mono text-[11px] text-[#4A5056]">{profile.email}</p>
            <span className="inline-block rounded border border-[#E5E2D9] bg-[#F7F6F2] px-2 py-0.5 font-mono text-[10px] font-medium text-[#14171A]">
              {profile.role}
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={onSignOut}
          className="w-full rounded border border-[#D4CFC4] bg-white px-3 py-1.5 text-xs font-medium text-[#14171A] transition hover:border-[#1B365D]"
        >
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-[#E5E2D9] bg-white lg:block print:hidden">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation"
          className="fixed inset-0 z-50 flex lg:hidden print:hidden"
        >
          <div
            className="fixed inset-0 bg-[#14171A]/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-64 border-r border-[#E5E2D9] bg-white shadow-xl">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
}
