import { ArrowDownRight, ArrowUpRight, Scale } from "lucide-react";
import { Card } from "@/components/ui/card";
import { formatCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";

type TransactionsSummaryProps = {
  totals: { incomeCents: number; expenseCents: number };
  count: number;
  currency: string;
  filtered: boolean;
};

/** Totals for everything matching the current filters (all pages, not just this one). */
export function TransactionsSummary({
  totals,
  count,
  currency,
  filtered,
}: TransactionsSummaryProps) {
  const net = totals.incomeCents - totals.expenseCents;
  const stats = [
    {
      label: "Income",
      value: formatCurrency(totals.incomeCents, currency),
      icon: ArrowUpRight,
      iconClass: "bg-success/12 text-success",
    },
    {
      label: "Expenses",
      value: formatCurrency(totals.expenseCents, currency),
      icon: ArrowDownRight,
      iconClass: "bg-destructive/12 text-destructive",
    },
    {
      label: "Net",
      value: formatCurrency(net, currency, { signDisplay: "exceptZero" }),
      icon: Scale,
      iconClass: "bg-primary/10 text-primary",
    },
  ];

  return (
    <section aria-label="Totals" className="grid grid-cols-3 gap-2 sm:gap-3">
      {stats.map((stat) => (
        <Card key={stat.label} className="flex items-center gap-3 p-3 sm:p-4">
          <span
            className={cn(
              "hidden size-9 shrink-0 items-center justify-center rounded-lg sm:flex",
              stat.iconClass,
            )}
          >
            <stat.icon className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs text-muted-foreground">
              {stat.label}
              {filtered ? <span className="hidden sm:inline"> (filtered)</span> : null}
            </p>
            <p className="truncate text-sm font-semibold tabular-nums sm:text-lg">{stat.value}</p>
          </div>
        </Card>
      ))}
      <p className="sr-only">
        {count} {count === 1 ? "transaction" : "transactions"}
      </p>
    </section>
  );
}
