import { TrendingUp } from "lucide-react";
import { CategoryChip } from "@/components/categories/category-icon";
import { Card } from "@/components/ui/card";
import { getBudgetProgress, projectMonthEnd } from "@/lib/budgets";
import { formatCurrency } from "@/lib/money";
import { monthTransactionsHref } from "@/lib/transactions-query";
import { cn } from "@/lib/utils";
import { type BudgetWithSpending } from "@/types/finance";
import { BudgetMeter } from "./budget-meter";
import { BudgetRowActions } from "./budget-row-actions";
import { BudgetStatusBadge } from "./budget-status";

/** How far the month has progressed, for the month-end forecast. */
export type MonthPace = { elapsedDays: number; totalDays: number };

type BudgetCardProps = {
  budget: BudgetWithSpending;
  month: string;
  currency: string;
  /** Set while the month is in progress; enables the forecast. */
  pace?: MonthPace | null;
};

const percentFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function BudgetCard({ budget, month, currency, pace }: BudgetCardProps) {
  const { category, spentCents, limitCents, alertThreshold, transactionCount } = budget;
  const { percent, remainingCents, status } = getBudgetProgress(budget);
  const projected = pace ? projectMonthEnd(spentCents, pace.elapsedDays, pace.totalDays) : null;
  const showForecast = projected !== null && status !== "exceeded" && projected > limitCents;
  const money = (cents: number) => formatCurrency(cents, currency);

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-start gap-3">
        <CategoryChip color={category.color} icon={category.icon} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-medium">{category.name}</h3>
          <p className="text-xs text-muted-foreground">
            {transactionCount} {transactionCount === 1 ? "transaction" : "transactions"}
          </p>
        </div>
        <BudgetRowActions
          budget={budget}
          currency={currency}
          transactionsHref={monthTransactionsHref(month, {
            type: "EXPENSE",
            category: category.id,
          })}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-2xl font-semibold tracking-tight">{money(spentCents)}</span>
          <span className="text-sm text-muted-foreground">of {money(limitCents)}</span>
        </p>
        <BudgetStatusBadge status={status} />
      </div>

      <BudgetMeter
        percent={percent}
        alertThreshold={alertThreshold}
        status={status}
        label={`${category.name} budget`}
        valueText={`${money(spentCents)} of ${money(limitCents)} spent`}
      />

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        <span
          className={cn("font-medium", remainingCents < 0 ? "text-destructive" : "text-foreground")}
        >
          {remainingCents < 0 ? `${money(-remainingCents)} over` : `${money(remainingCents)} left`}
        </span>
        <span className="text-muted-foreground">
          {percentFormat.format(percent)}% used · alert at {alertThreshold}%
        </span>
      </div>

      {showForecast ? (
        <p className="flex items-start gap-1.5 border-t pt-3 text-xs text-muted-foreground">
          <TrendingUp className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          At this pace you’ll spend about {money(projected)} by the end of the month.
        </p>
      ) : null}
    </Card>
  );
}
