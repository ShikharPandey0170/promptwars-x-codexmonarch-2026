'use client';

import Link from 'next/link';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
      <div
        role="alert"
        aria-live="assertive"
        className="w-full rounded-md border border-[#9E2A2B]/30 bg-white p-8"
      >
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#9E2A2B]">
          Application error
        </p>
        <h1 className="mt-2 font-serif text-2xl font-semibold text-[#14171A]">
          Something went wrong while loading this page
        </h1>
        <p className="mt-2 text-sm text-[#4A5056]">
          An unexpected error occurred. Your session and verification records remain safe.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded bg-[#1B365D] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#142947] focus:outline-none focus:ring-2 focus:ring-[#1B365D] focus:ring-offset-2"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded border border-[#D4CFC4] bg-white px-4 py-2 text-sm font-medium text-[#14171A] transition hover:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D] focus:ring-offset-2"
          >
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
