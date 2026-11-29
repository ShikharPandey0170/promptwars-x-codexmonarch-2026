import { Suspense } from 'react';
import Link from 'next/link';
import { AuthPanel } from '@/components/AuthPanel';
import { BrandMark } from '@/components/BrandMark';

export default function AuthPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F7F6F2] lg:grid lg:grid-cols-12">
      <aside className="flex flex-col justify-center gap-6 border-b border-[#E5E2D9] bg-white p-6 sm:p-8 lg:col-span-5 lg:border-b-0 lg:border-r lg:p-12">
        <div>
          <BrandMark href="/" />
          <h1 className="mt-6 font-serif text-2xl font-semibold leading-tight tracking-tight text-[#14171A] sm:mt-8 sm:text-3xl">
            Sign in to TrustOffer
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#4A5056]">
            Verify employment offers, inspect SHA-256 duplicates, control consent-gated
            compensation, and report fraudulent recruiters.
          </p>
        </div>

        <ul className="hidden space-y-2 border-t border-[#E5E2D9] pt-5 text-xs text-[#4A5056] lg:block">
          <li>Server-verified Firebase Auth tokens and role custom claims</li>
          <li>Consent-isolated compensation vault and append-only audit log</li>
          <li>Publicly searchable evidence-backed fraud blacklist</li>
        </ul>

        <div className="text-xs">
          <Link href="/blacklist" className="font-semibold text-[#1B365D] underline underline-offset-4">
            Search the public fraud blacklist
          </Link>
        </div>
      </aside>

      <main className="flex flex-1 items-center justify-center p-4 py-8 sm:p-12 lg:col-span-7">
        <div className="w-full max-w-md">
          <Suspense fallback={<div className="h-96 animate-pulse rounded-md border border-[#E5E2D9] bg-white" />}>
            <AuthPanel />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
