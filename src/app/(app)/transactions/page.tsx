import { Download, Plus, ReceiptText, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TransactionFilters } from "@/components/transactions/transaction-filters";
import { TransactionFormDialog } from "@/components/transactions/transaction-form-dialog";
import { TransactionsProvider } from "@/components/transactions/transactions-context";
import { TransactionsPagination } from "@/components/transactions/transactions-pagination";
import { TransactionsSummary } from "@/components/transactions/transactions-summary";
import { TransactionsTable } from "@/components/transactions/transactions-table";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { todayUtc } from "@/lib/dates";
import {
  TRANSACTIONS_PATH,
  getPeriodPresets,
  hasActiveFilters,
  transactionsExportHref,
} from "@/lib/transactions-query";
import { parseTransactionFilters } from "@/lib/validations/transaction";
import { getCurrentUser } from "@/server/auth/dal";
import { listCategoryOptions } from "@/server/services/category.service";
import { listTransactions } from "@/server/services/transaction.service";

export const metadata: Metadata = { title: "Transactions" };

export default function TransactionsPage({ searchParams }: PageProps<"/transactions">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions"
        description="Search, filter and manage all of your income and expenses."
        actions={
          <Suspense fallback={<AddTransactionButton disabled />}>
            <AddTransaction />
          </Suspense>
        }
      />
      <Suspense fallback={<TransactionsSkeleton />}>
        <TransactionsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function AddTransactionButton({ disabled }: { disabled?: boolean }) {
  return (
    <Button disabled={disabled}>
      <Plus />
      Add transaction
    </Button>
  );
}

async function AddTransaction() {
  const user = await getCurrentUser();
  const categories = await listCategoryOptions(user.id);
  return (
    <TransactionsProvider categories={categories} currency={user.currency}>
      <TransactionFormDialog trigger={<AddTransactionButton />} />
    </TransactionsProvider>
  );
}

async function TransactionsContent({
  searchParams,
}: {
  searchParams: PageProps<"/transactions">["searchParams"];
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  const filters = parseTransactionFilters(params);
  const [result, categories] = await Promise.all([
    listTransactions(user.id, filters),
    listCategoryOptions(user.id),
  ]);
  // The service clamps an out-of-range page, so links are built from the page actually shown.
  const shownFilters = { ...filters, page: result.page };
  const filtered = hasActiveFilters(filters);

  return (
    <TransactionsProvider categories={categories} currency={user.currency}>
      <div className="space-y-6">
        <TransactionFilters
          filters={shownFilters}
          categories={categories}
          periods={getPeriodPresets(todayUtc())}
        />
        <TransactionsSummary
          totals={result.totals}
          count={result.totalCount}
          currency={user.currency}
          filtered={filtered}
        />
        {result.totalCount === 0 ? (
          filtered ? (
            <EmptyState
              icon={SearchX}
              title="No matching transactions"
              description="Try a different search term or widen the date range."
              action={
                <Button variant="outline" asChild>
                  <Link href={TRANSACTIONS_PATH}>Clear filters</Link>
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={ReceiptText}
              title="No transactions yet"
              description="Add your first income or expense to start tracking where your money goes."
              action={<TransactionFormDialog trigger={<AddTransactionButton />} />}
            />
          )
        ) : (
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
              <p className="text-sm text-muted-foreground">
                {filtered ? "Matching transactions" : "All transactions"}
              </p>
              <Button variant="outline" size="sm" asChild>
                <a href={transactionsExportHref(filters)} download>
                  <Download />
                  Export CSV
                </a>
              </Button>
            </div>
            <div className="px-4 md:px-0">
              <TransactionsTable
                items={result.items}
                filters={shownFilters}
                currency={user.currency}
              />
            </div>
            <div className="border-t px-4 py-3">
              <TransactionsPagination
                filters={shownFilters}
                page={result.page}
                pageCount={result.pageCount}
                totalCount={result.totalCount}
              />
            </div>
          </Card>
        )}
      </div>
    </TransactionsProvider>
  );
}

function TransactionsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading transactions">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_10rem_12rem_11rem]">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-9" />
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-[74px] rounded-xl" />
        ))}
      </div>
      <Card className="overflow-hidden">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="flex items-center gap-4 border-b px-4 py-3 last:border-0">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="hidden h-4 w-32 md:block" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </Card>
    </div>
  );
}
