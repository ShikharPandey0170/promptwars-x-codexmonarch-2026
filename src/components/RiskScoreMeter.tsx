export function RiskScoreMeter({
  score,
  level,
  compact = false,
}: {
  score: number;
  level?: 'LOW' | 'MEDIUM' | 'HIGH' | string;
  compact?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const activeSegments = Math.round(clamped / 10);
  const fill =
    level === 'HIGH' ? 'bg-[#9E2A2B]' : level === 'MEDIUM' ? 'bg-[#B45309]' : 'bg-[#16423C]';

  if (compact) {
    return (
      <div className="w-28">
        <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-[#4A5056]">
          <span>Risk</span>
          <span>{clamped}/100</span>
        </div>
        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#F7F6F2]">
          <div className={`h-full transition-all ${fill}`} style={{ width: `${clamped}%` }} />
        </div>
      </div>
    );
  }

  return (
    <div role="img" className="flex items-center gap-1.5" aria-label={`Risk meter ${clamped} out of 100`}>
      {Array.from({ length: 10 }).map((_, idx) => (
        <span
          key={idx}
          className={`h-2 w-3.5 rounded-xs transition-colors ${idx < activeSegments ? fill : 'bg-[#E5E2D9]'}`}
        />
      ))}
    </div>
  );
}
