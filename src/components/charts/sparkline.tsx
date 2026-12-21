import { cn } from "@/lib/utils";

type SparklineProps = {
  /** Values oldest first; `null` leaves a gap. The last value is highlighted. */
  values: (number | null)[];
  className?: string;
};

/**
 * Decorative trend line for a stat tile: the history in a muted tone and the
 * current period as an accent dot. Values are available elsewhere on the page,
 * so it is hidden from assistive technology.
 */
export function Sparkline({ values, className }: SparklineProps) {
  const known = values.filter((value): value is number => value !== null);
  if (known.length < 2) return <div className={cn("h-8", className)} aria-hidden="true" />;

  const min = Math.min(...known);
  const max = Math.max(...known);
  const span = max - min || 1;
  const x = (index: number) => (values.length === 1 ? 50 : (index / (values.length - 1)) * 100);
  // Keep 2 units of padding so the stroke is never clipped at the extremes.
  const y = (value: number) => 2 + (1 - (value - min) / span) * 28;

  // Split into segments at gaps so missing values are not bridged.
  const segments: string[] = [];
  let current: string[] = [];
  values.forEach((value, index) => {
    if (value === null) {
      if (current.length > 1) segments.push(current.join(" "));
      current = [];
      return;
    }
    current.push(`${x(index).toFixed(2)},${y(value).toFixed(2)}`);
  });
  if (current.length > 1) segments.push(current.join(" "));

  const last = values.at(-1);

  return (
    <div className={cn("relative h-8", className)} aria-hidden="true">
      <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="size-full overflow-visible">
        {segments.map((points) => (
          <polyline
            key={points}
            points={points}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            className="text-muted-foreground/45"
          />
        ))}
      </svg>
      {last !== null && last !== undefined ? (
        <span
          className="absolute right-0 size-2 translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
          style={{ top: `${(y(last) / 32) * 100}%` }}
        />
      ) : null}
    </div>
  );
}
