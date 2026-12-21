import { cn } from "@/lib/utils";

type ProgressTone = "default" | "success" | "warning" | "destructive";

const toneClass: Record<ProgressTone, string> = {
  default: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
};

type ProgressProps = {
  /** Percentage; values outside 0–100 are clamped for the bar but still announced. */
  value: number;
  tone?: ProgressTone;
  className?: string;
  label?: string;
};

export function Progress({ value, tone = "default", className, label }: ProgressProps) {
  const safeValue = Number.isFinite(value) ? value : 0;
  const width = Math.min(Math.max(safeValue, 0), 100);

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(safeValue)}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)}
    >
      <div
        data-testid="progress-indicator"
        className={cn("h-full rounded-full transition-[width] duration-500", toneClass[tone])}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}
