import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ChartCard, LegendItem } from "@/components/charts/chart-card";
import { IncomeExpenseChart, IncomeExpenseTable } from "@/components/charts/income-expense-chart";
import { BudgetSummaryCard } from "@/components/budgets/budget-summary-card";
import { CategorySpending } from "@/components/dashboard/category-spending";
import { KpiRow } from "@/components/dashboard/kpi-row";
import { RecentTransactions } from "@/components/dashboard/recent-transactions";
import { MonthFrame, MonthPicker } from "@/components/shared/month-navigation";
import { TransactionFormDialog } from "@/components/transactions/transaction-form-dialog";
import { TransactionsProvider } from "@/components/transactions/transactions-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getMonthNavigation, resolveMonthParam } from "@/lib/analytics";
import { todayUtc } from "@/lib/dates";
import { getCurrentUser } from "@/server/auth/dal";
import { listCategoryOptions } from "@/server/services/category.service";
import { getDashboardData } from "@/server/services/dashboard.service";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<HeaderSkeleton />}>
        <DashboardHeader />
      </Suspense>
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function DashboardHeader() {
  const user = await getCurrentUser();
  const categories = await listCategoryOptions(user.id);
  const firstName = user.name.split(" ")[0];
  return (
    <PageHeader
      title={`Welcome back, ${firstName}`}
      description="Here's an overview of your financial health."
      actions={
        <TransactionsProvider categories={categories} currency={user.currency}>
          <TransactionFormDialog
            trigger={
              <Button>
                <Plus />
                Add transaction
              </Button>
            }
          />
        </TransactionsProvider>
      }
    />
  );
}

async function DashboardContent({
  searchParams,
}: {
  searchParams: PageProps<"/dashboard">["searchParams"];
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  const today = todayUtc();
  const month = resolveMonthParam(params.month, today);
  const data = await getDashboardData(user.id, month, today);
  const navigation = getMonthNavigation(month, today);
  const monthLabel = navigation.label;

  return (
    <MonthFrame>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthPicker {...navigation} />
        <p className="text-xs text-muted-foreground">
          {data.partial
            ? `Month to date, compared with ${data.previous.label}`
            : `Compared with ${data.previous.label}`}
        </p>
      </div>

      <KpiRow data={data} currency={user.currency} />

      <div className="grid gap-6 xl:grid-cols-5">
        <ChartCard
          className="xl:col-span-3"
          title="Income vs expenses"
          description={`Monthly totals for the 12 months up to ${monthLabel}`}
          legend={
            <>
              <LegendItem label="Income" swatchClassName="bg-chart-income" />
              <LegendItem label="Expenses" swatchClassName="bg-chart-expense" />
            </>
          }
          chart={
            <IncomeExpenseChart
              data={data.monthly}
              currency={user.currency}
              highlightMonth={month}
            />
          }
          table={<IncomeExpenseTable data={data.monthly} currency={user.currency} />}
        />
        <CategorySpending
          className="xl:col-span-2"
          items={data.spending}
          month={month}
          monthLabel={monthLabel}
          currency={user.currency}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <RecentTransactions items={data.recent} currency={user.currency} />
        <BudgetSummaryCard
          budgets={data.budgets}
          month={month}
          monthLabel={monthLabel}
          currency={user.currency}
        />
      </div>
    </MonthFrame>
  );
}

function HeaderSkeleton() {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="h-9 w-40" />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <Skeleton className="h-8 w-60" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-[134px] rounded-xl" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="h-[380px] p-5 lg:col-span-3">
          <Skeleton className="h-full" />
        </Card>
        <Card className="h-[380px] p-5 lg:col-span-2">
          <Skeleton className="h-full" />
        </Card>
      </div>
    </div>
  );
}
