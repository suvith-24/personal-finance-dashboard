import Link from "next/link";
import { BudgetStatusBadge } from "@/components/budgets/budget-status";
import { CategoryChip } from "@/components/categories/category-icon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader,
} from "@/components/ui/table";
import { getBudgetProgress } from "@/lib/budgets";
import { formatCurrency } from "@/lib/money";
import { monthTransactionsHref } from "@/lib/transactions-query";
import { cn } from "@/lib/utils";
import { type TransactionTypeValue } from "@/lib/validations/transaction";
import { type CategoryReportRow } from "@/types/finance";

type CategoryBreakdownProps = {
  title: string;
  description: string;
  type: TransactionTypeValue;
  rows: CategoryReportRow[];
  totalCents: number;
  month: string;
  currency: string;
  emptyText: string;
};

const shareFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const wholePercent = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/**
 * Every category of one type with its total and share; expense rows also
 * show how they compare with their budget. Unlike the dashboard chart, no
 * category is folded away: a report lists everything.
 */
export function CategoryBreakdown({
  title,
  description,
  type,
  rows,
  totalCents,
  month,
  currency,
  emptyText,
}: CategoryBreakdownProps) {
  const showBudget = type === "EXPENSE";
  const totalCount = rows.reduce((sum, row) => sum + row.transactionCount, 0);
  const money = (cents: number) => formatCurrency(cents, currency);
  const barClass = type === "EXPENSE" ? "bg-chart-expense" : "bg-chart-income";

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="px-0 pb-2">
        {rows.length === 0 ? (
          <p className="px-6 pb-4 text-sm text-muted-foreground">{emptyText}</p>
        ) : (
          <Table>
            <caption className="sr-only">{title}</caption>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Category</TableHead>
                <TableHead className="text-right">Transactions</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className={cn("text-right", !showBudget && "pr-6")}>Share</TableHead>
                {showBudget ? <TableHead className="pr-6 text-right">Budget</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const progress = row.budget
                  ? getBudgetProgress({
                      spentCents: row.amountCents,
                      limitCents: row.budget.limitCents,
                      alertThreshold: row.budget.alertThreshold,
                    })
                  : null;
                return (
                  <TableRow key={row.category.id}>
                    <TableRowHeader className="pl-6 text-foreground">
                      <Link
                        href={monthTransactionsHref(month, { type, category: row.category.id })}
                        className="flex items-center gap-3 hover:underline"
                      >
                        <CategoryChip
                          color={row.category.color}
                          icon={row.category.icon}
                          size="sm"
                        />
                        {row.category.name}
                      </Link>
                    </TableRowHeader>
                    <TableCell className="text-right tabular-nums">
                      {row.transactionCount}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {money(row.amountCents)}
                    </TableCell>
                    <TableCell className={cn("text-right", !showBudget && "pr-6")}>
                      <span className="inline-flex items-center justify-end gap-2.5">
                        <span
                          aria-hidden="true"
                          className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-muted sm:block"
                        >
                          <span
                            className={cn("block h-full rounded-full", barClass)}
                            style={{ width: `${Math.min(row.share, 100)}%` }}
                          />
                        </span>
                        <span className="w-12 tabular-nums">{shareFormat.format(row.share)}%</span>
                      </span>
                    </TableCell>
                    {showBudget ? (
                      <TableCell className="pr-6 text-right">
                        {row.budget && progress ? (
                          <span className="inline-flex flex-col items-end gap-1">
                            <span className="text-xs text-muted-foreground tabular-nums">
                              {wholePercent.format(progress.percent)}% of{" "}
                              {money(row.budget.limitCents)}
                            </span>
                            <BudgetStatusBadge status={progress.status} />
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    ) : null}
                  </TableRow>
                );
              })}
            </TableBody>
            <tfoot className="border-t font-medium">
              <TableRow className="hover:bg-transparent">
                <TableRowHeader className="pl-6 font-medium text-foreground">Total</TableRowHeader>
                <TableCell className="text-right tabular-nums">{totalCount}</TableCell>
                <TableCell className="text-right tabular-nums">{money(totalCents)}</TableCell>
                <TableCell className={cn("text-right tabular-nums", !showBudget && "pr-6")}>
                  100.0%
                </TableCell>
                {showBudget ? <TableCell className="pr-6" /> : null}
              </TableRow>
            </tfoot>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
