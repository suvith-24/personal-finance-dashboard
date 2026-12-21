import { type BudgetStatus } from "@/lib/budgets";
import { cn } from "@/lib/utils";
import { budgetStatusMeta } from "./budget-status";

type BudgetMeterProps = {
  percent: number;
  alertThreshold: number;
  status: BudgetStatus;
  /** Accessible name, e.g. "Groceries budget". */
  label: string;
  /** Spoken value, e.g. "$410.00 of $600.00 spent". */
  valueText: string;
  className?: string;
};

const percentFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/**
 * Spending against a limit: the fill shows the share used (full once over the
 * limit) and a tick marks the alert threshold.
 */
export function BudgetMeter({
  percent,
  alertThreshold,
  status,
  label,
  valueText,
  className,
}: BudgetMeterProps) {
  const fill = Math.min(Math.max(percent, 0), 100);
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(fill)}
      aria-valuetext={`${valueText} (${percentFormat.format(percent)}%)`}
      className={cn("relative h-2 w-full rounded-full bg-muted", className)}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-500",
          budgetStatusMeta[status].meter,
        )}
        style={{ width: `${fill}%`, minWidth: percent > 0 ? 4 : 0 }}
      />
      {alertThreshold < 100 ? (
        <span
          aria-hidden="true"
          title={`Alert at ${alertThreshold}%`}
          className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-full bg-foreground/35 ring-2 ring-card"
          style={{ left: `${alertThreshold}%` }}
        />
      ) : null}
    </div>
  );
}
