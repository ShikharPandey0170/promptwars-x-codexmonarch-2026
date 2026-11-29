import Link from 'next/link';
import { BrandMark } from '@/components/BrandMark';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F7F6F2]">
      <header className="border-b border-[#E5E2D9] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <BrandMark href="/" />
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#9E2A2B]">
          404 — Page not found
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-[-0.02em] text-[#14171A]">
          This verification record or page does not exist
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#4A5056]">
          The URL may be mistyped or the record may have been removed. Return to the TrustOffer
          home page or open your workspace.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="rounded bg-[#1B365D] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#142947] focus:outline-none focus:ring-2 focus:ring-[#1B365D] focus:ring-offset-2"
          >
            Back to home
          </Link>
          <Link
            href="/dashboard"
            className="rounded border border-[#D4CFC4] bg-white px-4 py-2 text-sm font-medium text-[#14171A] transition hover:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D] focus:ring-offset-2"
          >
            Open workspace
          </Link>
        </div>
      </main>
    </div>
  );
}
