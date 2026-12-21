import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import Link from "next/link";
import { CategoryChip, CategoryLabel } from "@/components/categories/category-icon";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDisplayDate, parseDateOnly } from "@/lib/dates";
import { TRANSACTIONS_PATH, buildTransactionsQuery, nextSort } from "@/lib/transactions-query";
import { cn } from "@/lib/utils";
import { type SortField, type TransactionFilters } from "@/lib/validations/transaction";
import { type TransactionListItem } from "@/types/finance";
import { TransactionAmount } from "./transaction-amount";
import { TransactionRowActions } from "./transaction-row-actions";

type TransactionsTableProps = {
  items: TransactionListItem[];
  filters: TransactionFilters;
  currency: string;
};

function displayDate(value: string) {
  const date = parseDateOnly(value);
  return date ? formatDisplayDate(date) : value;
}

/** Desktop table plus a stacked card list on small screens. */
export function TransactionsTable({ items, filters, currency }: TransactionsTableProps) {
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <caption className="sr-only">
            Transactions, sorted by {filters.sort}{" "}
            {filters.order === "asc" ? "ascending" : "descending"}
          </caption>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <SortableHead field="date" label="Date" filters={filters} className="w-32" />
              <SortableHead field="description" label="Description" filters={filters} />
              <SortableHead field="category" label="Category" filters={filters} className="w-44" />
              <SortableHead
                field="amount"
                label="Amount"
                filters={filters}
                align="right"
                className="w-36"
              />
              <TableHead className="w-12">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((transaction) => (
              <TableRow key={transaction.id}>
                <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                  {displayDate(transaction.date)}
                </TableCell>
                <TableCell className="max-w-0">
                  <p className="truncate font-medium">{transaction.description}</p>
                  {transaction.notes ? (
                    <p className="truncate text-xs text-muted-foreground">{transaction.notes}</p>
                  ) : null}
                </TableCell>
                <TableCell>
                  <CategoryLabel category={transaction.category} className="max-w-44" />
                </TableCell>
                <TableCell className="text-right">
                  <TransactionAmount
                    type={transaction.type}
                    amountCents={transaction.amountCents}
                    currency={currency}
                  />
                </TableCell>
                <TableCell className="py-2 pr-2 text-right">
                  <TransactionRowActions transaction={transaction} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="divide-y md:hidden" aria-label="Transactions">
        {items.map((transaction) => (
          <li key={transaction.id} className="flex items-center gap-3 py-3">
            <CategoryChip
              color={transaction.category.color}
              icon={transaction.category.icon}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{transaction.description}</p>
              <p className="truncate text-xs text-muted-foreground">
                {transaction.category.name} · {displayDate(transaction.date)}
              </p>
            </div>
            <TransactionAmount
              type={transaction.type}
              amountCents={transaction.amountCents}
              currency={currency}
              className="text-sm"
            />
            <TransactionRowActions transaction={transaction} />
          </li>
        ))}
      </ul>
    </>
  );
}

type SortableHeadProps = {
  field: SortField;
  label: string;
  filters: TransactionFilters;
  align?: "left" | "right";
  className?: string;
};

function SortableHead({ field, label, filters, align = "left", className }: SortableHeadProps) {
  const active = filters.sort === field;
  const Icon = !active ? ArrowUpDown : filters.order === "asc" ? ArrowUp : ArrowDown;
  const href = `${TRANSACTIONS_PATH}${buildTransactionsQuery(filters, nextSort(filters, field))}`;

  return (
    <TableHead
      aria-sort={active ? (filters.order === "asc" ? "ascending" : "descending") : undefined}
      className={cn(align === "right" && "text-right", className)}
    >
      <Link
        href={href}
        scroll={false}
        className={cn(
          "-mx-1 inline-flex items-center gap-1 rounded px-1 uppercase transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          active && "text-foreground",
        )}
      >
        {label}
        <Icon className={cn("size-3.5", !active && "opacity-50")} aria-hidden="true" />
        <span className="sr-only">
          {active
            ? `, sorted ${filters.order === "asc" ? "ascending" : "descending"}. Change sort order`
            : ", sort by this column"}
        </span>
      </Link>
    </TableHead>
  );
}
