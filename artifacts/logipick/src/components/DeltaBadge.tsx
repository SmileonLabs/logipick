import { TrendingUp, TrendingDown } from "lucide-react";

export function DeltaBadge({
  current,
  previous,
  format,
  testId,
}: {
  current: number;
  previous: number | null;
  format: (v: number) => string;
  testId?: string;
}) {
  if (previous === null) return null;
  const diff = current - previous;
  const rounded = Math.round(diff * 10) / 10;
  if (rounded === 0) {
    return (
      <span
        data-testid={testId}
        className="inline-flex items-center text-[11px] font-medium text-gray-400 mt-1"
      >
        전월과 동일
      </span>
    );
  }
  const up = rounded > 0;
  return (
    <span
      data-testid={testId}
      className={`inline-flex items-center gap-0.5 text-[11px] font-semibold mt-1 ${
        up ? "text-emerald-600" : "text-rose-500"
      }`}
    >
      {up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {format(Math.abs(rounded))}
    </span>
  );
}
