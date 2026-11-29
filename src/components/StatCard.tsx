import type { ReactNode } from 'react';

export function StatCard({
  label,
  value,
  caption,
  icon,
  tone = 'neutral',
}: {
  label: string;
  value: number | string;
  caption: string;
  icon: ReactNode;
  tone?: 'neutral' | 'seal' | 'ochre' | 'crimson';
}) {
  const valueColor =
    tone === 'seal'
      ? 'text-[#16423C]'
      : tone === 'ochre'
        ? 'text-[#B45309]'
        : tone === 'crimson'
          ? 'text-[#9E2A2B]'
          : 'text-[#14171A]';

  return (
    <div className="rounded-md border border-[#E5E2D9] bg-white p-5 transition hover:border-[#CFCAC0]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-[#4A5056]">{label}</p>
        <span className="flex h-8 w-8 items-center justify-center rounded border border-[#E5E2D9] bg-[#F7F6F2] text-[#1B365D]">
          {icon}
        </span>
      </div>
      <p className={`mt-2.5 font-serif text-3xl font-semibold tabular-nums ${valueColor}`}>
        {value}
      </p>
      <p className="mt-1 text-xs text-[#4A5056]">{caption}</p>
    </div>
  );
}
