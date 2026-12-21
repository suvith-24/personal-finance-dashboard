import { Card } from "@/components/ui/card";
import { getBudgetStatus, type BudgetStatus } from "@/lib/budgets";
import { formatCurrency } from "@/lib/money";
import { type BudgetWithSpending } from "@/types/finance";
import { BudgetStatusBadge } from "./budget-status";

/** Totals across every budget for the month, and how many are in each status. */
export function BudgetsSummary({
  budgets,
  currency,
}: {
  budgets: BudgetWithSpending[];
  currency: string;
}) {
  const limit = budgets.reduce((sum, budget) => sum + budget.limitCents, 0);
  const spent = budgets.reduce((sum, budget) => sum + budget.spentCents, 0);
  const remaining = limit - spent;
  const counts: Record<BudgetStatus, number> = { exceeded: 0, warning: 0, "on-track": 0 };
  for (const budget of budgets) counts[getBudgetStatus(budget)] += 1;
  const usedPercent = limit > 0 ? Math.round((spent / limit) * 100) : 0;

  return (
    <section aria-label="Budget totals" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <SummaryTile label="Total budgeted" value={formatCurrency(limit, currency)}>
        Across {budgets.length} {budgets.length === 1 ? "category" : "categories"}
      </SummaryTile>
      <SummaryTile label="Spent" value={formatCurrency(spent, currency)}>
        {usedPercent}% of your budgets
      </SummaryTile>
      <SummaryTile
        label={remaining < 0 ? "Over budget" : "Remaining"}
        value={formatCurrency(Math.abs(remaining), currency)}
      >
        {remaining < 0 ? "More than you planned in total" : "Left to spend this month"}
      </SummaryTile>
      <Card className="flex flex-col gap-3 p-5">
        <p className="text-sm text-muted-foreground">Status</p>
        <ul className="space-y-2 text-sm">
          {(["exceeded", "warning", "on-track"] as const).map((status) => (
            <li key={status} className="flex items-center justify-between gap-3">
              <BudgetStatusBadge status={status} />
              <span className="font-semibold">{counts[status]}</span>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

function SummaryTile({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-2 p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="truncate text-2xl font-semibold tracking-tight">{value}</p>
      <p className="text-xs text-muted-foreground">{children}</p>
    </Card>
  );
}
