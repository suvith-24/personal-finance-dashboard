import { PiggyBank, Plus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BudgetCard, type MonthPace } from "@/components/budgets/budget-card";
import { BudgetFormDialog } from "@/components/budgets/budget-form-dialog";
import { BudgetsSummary } from "@/components/budgets/budgets-summary";
import { MonthFrame, MonthPicker } from "@/components/shared/month-navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getMonthNavigation, resolveMonthParam } from "@/lib/analytics";
import { daysInMonth, toMonthKey, todayUtc } from "@/lib/dates";
import { getCurrentUser } from "@/server/auth/dal";
import { listBudgetsWithSpending } from "@/server/services/budget.service";
import { listCategoryOptions } from "@/server/services/category.service";
import { type BudgetWithSpending, type CategoryOption } from "@/types/finance";

export const metadata: Metadata = { title: "Budgets" };

export default function BudgetsPage({ searchParams }: PageProps<"/budgets">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Budgets"
        description="Set monthly spending limits and get alerted before you overspend."
        actions={
          <Suspense fallback={<Skeleton className="h-9 w-32" />}>
            <NewBudgetButton />
          </Suspense>
        }
      />
      <Suspense fallback={<BudgetsSkeleton />}>
        <BudgetsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Expense categories that can still get a budget (one budget per category). */
function availableCategories(categories: CategoryOption[], budgets: BudgetWithSpending[]) {
  const budgeted = new Set(budgets.map((budget) => budget.category.id));
  return categories.filter((category) => category.type === "EXPENSE" && !budgeted.has(category.id));
}

async function NewBudgetButton() {
  const user = await getCurrentUser();
  const [categories, budgets] = await Promise.all([
    listCategoryOptions(user.id),
    listBudgetsWithSpending(user.id, toMonthKey(todayUtc())),
  ]);
  return (
    <BudgetFormDialog
      currency={user.currency}
      availableCategories={availableCategories(categories, budgets)}
      trigger={
        <Button>
          <Plus />
          New budget
        </Button>
      }
    />
  );
}

async function BudgetsContent({
  searchParams,
}: {
  searchParams: PageProps<"/budgets">["searchParams"];
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  const today = todayUtc();
  const month = resolveMonthParam(params.month, today);
  const navigation = getMonthNavigation(month, today);
  const [budgets, categories] = await Promise.all([
    listBudgetsWithSpending(user.id, month),
    listCategoryOptions(user.id),
  ]);

  const pace: MonthPace | null = navigation.isCurrentMonth
    ? {
        elapsedDays: today.getUTCDate(),
        totalDays: daysInMonth(today.getUTCFullYear(), today.getUTCMonth()),
      }
    : null;

  return (
    <MonthFrame>
      <MonthPicker {...navigation} />

      {budgets.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="No budgets yet"
          description="Create a budget to track a category's spending against a monthly limit. You'll be alerted as you get close."
          action={
            <BudgetFormDialog
              currency={user.currency}
              availableCategories={availableCategories(categories, budgets)}
              trigger={
                <Button>
                  <Plus />
                  Create your first budget
                </Button>
              }
            />
          }
        />
      ) : (
        <>
          <BudgetsSummary budgets={budgets} currency={user.currency} />
          <section aria-label="Budgets" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {budgets.map((budget) => (
              <BudgetCard
                key={budget.id}
                budget={budget}
                month={month}
                currency={user.currency}
                pace={pace}
              />
            ))}
          </section>
        </>
      )}
    </MonthFrame>
  );
}

function BudgetsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading budgets">
      <Skeleton className="h-8 w-60" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-[118px] rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Card key={index} className="h-[212px] p-5">
            <Skeleton className="h-full" />
          </Card>
        ))}
      </div>
    </div>
  );
}
