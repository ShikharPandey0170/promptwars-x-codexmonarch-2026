import { Suspense } from 'react';
import Link from 'next/link';
import { AuthPanel } from '@/components/AuthPanel';
import { BrandMark } from '@/components/BrandMark';

export default function AuthPage() {
  return (
    <div className="min-h-screen bg-[#F7F6F2] lg:grid lg:grid-cols-12">
      <aside className="flex flex-col justify-between border-b border-[#E5E2D9] bg-white p-8 lg:col-span-5 lg:border-b-0 lg:border-r lg:p-12">
        <div>
          <BrandMark href="/" />
          <h1 className="mt-10 font-serif text-3xl font-semibold leading-tight tracking-tight text-[#14171A]">
            Sign in to TrustOffer
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#4A5056]">
            Verify employment offers, inspect SHA-256 duplicates, control consent-gated
            compensation, and report fraudulent recruiters.
          </p>
        </div>

        <div className="mt-8 space-y-3 border-t border-[#E5E2D9] pt-6 text-xs text-[#4A5056]">
          <p>Protected by Firebase Authentication, server-verified custom claims, and append-only audit logging.</p>
          <Link href="/blacklist" className="inline-block font-semibold text-[#1B365D] underline underline-offset-4">
            Search the public fraud blacklist
          </Link>
        </div>
      </aside>

      <main className="flex items-center justify-center p-6 sm:p-12 lg:col-span-7">
        <div className="w-full max-w-md">
          <Suspense fallback={<div className="h-96 animate-pulse rounded-md border border-[#E5E2D9] bg-white" />}>
            <AuthPanel />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
