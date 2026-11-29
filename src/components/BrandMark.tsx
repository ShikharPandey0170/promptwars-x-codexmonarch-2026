import Link from 'next/link';

export function BrandMark({ href = '/' }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 rounded focus:outline-none focus:ring-2 focus:ring-[#1B365D]"
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#1B365D] bg-[#1B365D] text-white">
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v6c0 5-3.5 8.5-7 9.5-3.5-1-7-4.5-7-9.5V6l7-3z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12l2 2 3.5-3.5" />
        </svg>
      </span>
      <span className="font-serif text-lg font-semibold tracking-tight text-[#14171A]">
        TrustOffer
      </span>
    </Link>
  );
}
