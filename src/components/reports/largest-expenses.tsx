import { CategoryChip } from "@/components/categories/category-icon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDisplayDate, parseDateOnly } from "@/lib/dates";
import { formatCurrency } from "@/lib/money";
import { type TransactionListItem } from "@/types/finance";

export function LargestExpenses({
  items,
  currency,
}: {
  items: TransactionListItem[];
  currency: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Largest expenses</CardTitle>
        <CardDescription>The biggest individual purchases this period.</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">No expenses in this period.</p>
        ) : (
          <ol className="divide-y">
            {items.map((item, index) => {
              const date = parseDateOnly(item.date);
              return (
                <li key={item.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="w-4 text-xs text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>
                  <CategoryChip color={item.category.color} icon={item.category.icon} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.description}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {item.category.name}
                      {date ? ` · ${formatDisplayDate(date)}` : ""}
                    </p>
                  </div>
                  <span className="text-sm font-medium tabular-nums">
                    {formatCurrency(item.amountCents, currency)}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
