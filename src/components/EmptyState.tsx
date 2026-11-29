import Link from 'next/link';

export function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <div className="rounded-md border border-dashed border-[#D4CFC4] bg-white p-12 text-center">
      <p className="font-serif text-lg font-semibold text-[#14171A]">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4A5056]">{description}</p>
      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="mt-5 inline-block rounded bg-[#1B365D] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#142947]"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
