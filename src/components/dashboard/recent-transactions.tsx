import { ArrowRight, ReceiptText } from "lucide-react";
import Link from "next/link";
import { CategoryChip } from "@/components/categories/category-icon";
import { TransactionAmount } from "@/components/transactions/transaction-amount";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDisplayDate, parseDateOnly } from "@/lib/dates";
import { TRANSACTIONS_PATH } from "@/lib/transactions-query";
import { cn } from "@/lib/utils";
import { type TransactionListItem } from "@/types/finance";

type RecentTransactionsProps = {
  items: TransactionListItem[];
  currency: string;
  className?: string;
};

export function RecentTransactions({ items, currency, className }: RecentTransactionsProps) {
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1">
          <CardTitle>Recent transactions</CardTitle>
          <CardDescription>Your latest income and expenses.</CardDescription>
        </div>
        <Link
          href={TRANSACTIONS_PATH}
          className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          View all
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>
      <CardContent className="flex-1">
        {items.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title="No transactions yet"
            description="Transactions you add will show up here."
            className="border-0"
          />
        ) : (
          <ul className="divide-y">
            {items.map((transaction) => {
              const date = parseDateOnly(transaction.date);
              return (
                <li
                  key={transaction.id}
                  className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <CategoryChip
                    color={transaction.category.color}
                    icon={transaction.category.icon}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{transaction.description}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {transaction.category.name}
                      {date ? ` · ${formatDisplayDate(date)}` : ""}
                    </p>
                  </div>
                  <TransactionAmount
                    type={transaction.type}
                    amountCents={transaction.amountCents}
                    currency={currency}
                    className="text-sm"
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
