import { ArrowRight, PiggyBank } from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { getBudgetProgress } from "@/lib/budgets";
import { formatCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";
import { type BudgetWithSpending } from "@/types/finance";
import { BudgetMeter } from "./budget-meter";
import { budgetStatusMeta } from "./budget-status";

const BUDGETS_PATH = "/budgets";
const MAX_ROWS = 5;

type BudgetSummaryCardProps = {
  /** Budgets with spending for the month, most used first. */
  budgets: BudgetWithSpending[];
  month: string;
  monthLabel: string;
  currency: string;
  className?: string;
};

/** The dashboard's view of budgets: the most-used ones first, with status. */
export function BudgetSummaryCard({
  budgets,
  month,
  monthLabel,
  currency,
  className,
}: BudgetSummaryCardProps) {
  const shown = budgets.slice(0, MAX_ROWS);
  const href = `${BUDGETS_PATH}?month=${month}`;

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1">
          <CardTitle>Budgets</CardTitle>
          <CardDescription>{monthLabel}</CardDescription>
        </div>
        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          {budgets.length > shown.length ? `View all ${budgets.length}` : "Manage"}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>
      <CardContent className="flex-1">
        {budgets.length === 0 ? (
          <EmptyState
            icon={PiggyBank}
            title="No budgets yet"
            description="Set monthly limits for your spending categories and get alerted before you go over."
            className="border-0"
            action={
              <Link
                href={BUDGETS_PATH}
                className="text-sm font-medium text-primary hover:underline"
              >
                Create a budget
              </Link>
            }
          />
        ) : (
          <ul className="space-y-4">
            {shown.map((budget) => {
              const { percent, status } = getBudgetProgress(budget);
              const { label, icon: Icon } = budgetStatusMeta[status];
              const spent = formatCurrency(budget.spentCents, currency);
              const limit = formatCurrency(budget.limitCents, currency);
              return (
                <li key={budget.id} className="space-y-2">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-medium">{budget.category.name}</span>
                      {status === "on-track" ? null : (
                        <span
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1 text-xs font-medium",
                            status === "exceeded"
                              ? "text-destructive"
                              : "text-warning-foreground dark:text-warning",
                          )}
                        >
                          <Icon className="size-3.5" aria-hidden="true" />
                          {label}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      <span className="font-medium text-foreground">{spent}</span> of {limit}
                    </span>
                  </div>
                  <BudgetMeter
                    percent={percent}
                    alertThreshold={budget.alertThreshold}
                    status={status}
                    label={`${budget.category.name} budget`}
                    valueText={`${spent} of ${limit} spent`}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
