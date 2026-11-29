export function RiskBadge({
  level,
  label,
}: {
  level?: 'LOW' | 'MEDIUM' | 'HIGH' | string;
  label: string;
}) {
  const styles =
    level === 'HIGH'
      ? 'border-[#9E2A2B]/30 bg-[#9E2A2B]/10 text-[#9E2A2B]'
      : level === 'MEDIUM'
        ? 'border-[#B45309]/30 bg-[#B45309]/10 text-[#B45309]'
        : 'border-[#16423C]/30 bg-[#16423C]/10 text-[#16423C]';

  return (
    <span className={`inline-flex shrink-0 whitespace-nowrap items-center rounded border px-2.5 py-0.5 font-mono text-xs font-medium ${styles}`}>
      {label}
    </span>
  );
}
