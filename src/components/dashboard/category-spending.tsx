import { ArrowRight, CircleEllipsis, PieChart } from "lucide-react";
import Link from "next/link";
import { CategoryIcon } from "@/components/categories/category-icon";
import { ChartCard } from "@/components/charts/chart-card";
import { EmptyState } from "@/components/ui/empty-state";
import { addDays, formatDateOnly, monthRange } from "@/lib/dates";
import { formatCurrency } from "@/lib/money";
import { TRANSACTIONS_PATH } from "@/lib/transactions-query";
import { cn } from "@/lib/utils";
import { type CategorySpending as CategorySpendingItem } from "@/types/finance";

type CategorySpendingProps = {
  items: CategorySpendingItem[];
  month: string;
  monthLabel: string;
  currency: string;
  className?: string;
};

const shareFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

function itemLabel(item: CategorySpendingItem) {
  return item.kind === "category" ? item.name : `Other (${item.categoryCount} categories)`;
}

/**
 * Ranked horizontal bars of the month's spending by category: one hue (the
 * expense color), largest first, the tail folded into "Other". Each row links
 * to the matching transactions.
 */
export function CategorySpending({
  items,
  month,
  monthLabel,
  currency,
  className,
}: CategorySpendingProps) {
  const total = items.reduce((sum, item) => sum + item.amountCents, 0);
  const max = Math.max(0, ...items.map((item) => item.amountCents));
  const { start, end } = monthRange(month);
  const from = formatDateOnly(start);
  // The transactions filter takes an inclusive end date.
  const to = formatDateOnly(addDays(end, -1));
  const hrefFor = (categoryId?: string) => {
    const params = new URLSearchParams({ type: "EXPENSE", from, to });
    if (categoryId) params.set("category", categoryId);
    return `${TRANSACTIONS_PATH}?${params.toString()}`;
  };

  if (items.length === 0) {
    return (
      <ChartCard
        title="Spending by category"
        description={monthLabel}
        className={className}
        chart={
          <EmptyState
            icon={PieChart}
            title="No spending recorded"
            description={`There are no expenses in ${monthLabel} yet.`}
            className="h-full border-0"
          />
        }
        table={<p className="text-sm text-muted-foreground">No expenses in {monthLabel}.</p>}
      />
    );
  }

  return (
    <ChartCard
      title="Spending by category"
      description={monthLabel}
      className={className}
      chart={
        <ul className="@container space-y-1" aria-label={`Spending by category in ${monthLabel}`}>
          {items.map((item) => {
            const content = (
              <>
                <span className="flex min-w-0 items-center gap-2 text-sm">
                  {item.kind === "category" ? (
                    <CategoryIcon
                      icon={item.icon}
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                  ) : (
                    <CircleEllipsis
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate">{itemLabel(item)}</span>
                </span>
                <span className="text-right text-sm font-medium tabular-nums @md:order-last">
                  {formatCurrency(item.amountCents, currency)}
                </span>
                <span className="col-span-2 h-2.5 @md:col-span-1" aria-hidden="true">
                  <span
                    className="block h-full rounded-r-[4px] bg-chart-expense transition-opacity group-hover:opacity-80"
                    style={{ width: `${(item.amountCents / max) * 100}%`, minWidth: 2 }}
                  />
                </span>
                <span className="sr-only">
                  ({shareFormat.format(item.share)}% of spending, {item.transactionCount}{" "}
                  {item.transactionCount === 1 ? "transaction" : "transactions"})
                </span>
                {/* Tooltip: the share and count stay off the bar (one number per bar). */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-full right-2 z-20 mt-1 hidden rounded-md border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-md group-hover:block group-focus-visible:block"
                >
                  <span className="font-semibold tabular-nums">
                    {shareFormat.format(item.share)}%
                  </span>
                  <span className="text-muted-foreground"> of spending · </span>
                  <span className="tabular-nums">{item.transactionCount}</span>
                  <span className="text-muted-foreground">
                    {item.transactionCount === 1 ? " transaction" : " transactions"}
                  </span>
                </span>
              </>
            );
            const rowClass =
              "group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-md px-2 py-2 @md:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_auto]";
            return (
              <li key={item.categoryId}>
                {item.kind === "category" ? (
                  <Link
                    href={hrefFor(item.categoryId)}
                    className={cn(
                      rowClass,
                      "transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    )}
                  >
                    {content}
                  </Link>
                ) : (
                  <div
                    tabIndex={0}
                    className={cn(
                      rowClass,
                      "outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    )}
                  >
                    {content}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      }
      table={
        <table className="w-full text-sm">
          <caption className="sr-only">Spending by category in {monthLabel}</caption>
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground uppercase">
              <th scope="col" className="py-2 pr-4 font-medium">
                Category
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                Amount
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Share
              </th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {items.map((item) => (
              <tr key={item.categoryId} className="border-b last:border-0">
                <th scope="row" className="py-2 pr-4 text-left font-normal">
                  {itemLabel(item)}
                </th>
                <td className="py-2 pr-4 text-right">
                  {formatCurrency(item.amountCents, currency)}
                </td>
                <td className="py-2 text-right">{shareFormat.format(item.share)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
      footer={
        <div className="flex items-center justify-between gap-3 border-t pt-4 text-sm">
          <p className="text-muted-foreground">
            Total{" "}
            <span className="font-semibold text-foreground">{formatCurrency(total, currency)}</span>
          </p>
          <Link
            href={hrefFor()}
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            View expenses
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      }
    />
  );
}
