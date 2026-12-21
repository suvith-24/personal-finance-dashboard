import "server-only";
import { type TransactionType } from "@prisma/client";
import { getCurrentPeriod, getPreviousPeriod } from "@/lib/analytics";
import { type MonthKey } from "@/lib/dates";
import { db } from "@/lib/db";
import { type CategoryReportRow, type MonthlyReport } from "@/types/finance";
import { listCategoryOptions } from "./category.service";
import { getPeriodSummary } from "./dashboard.service";
import { listLargestExpenses } from "./transaction.service";

const DAY_MS = 86_400_000;
const daysBetween = (start: Date, end: Date) =>
  Math.round((end.getTime() - start.getTime()) / DAY_MS);

/**
 * A month's statement: totals compared with the previous period, every
 * category's income or spending with its share and budget, and the largest
 * expenses. A month in progress covers month to date, like the dashboard.
 */
export async function getMonthlyReport(
  userId: string,
  month: MonthKey,
  today: Date,
): Promise<MonthlyReport> {
  const period = getCurrentPeriod(month, today);
  const previousPeriod = getPreviousPeriod(month, today);

  const [current, previous, groups, categories, budgets, largestExpenses] = await Promise.all([
    getPeriodSummary(userId, period),
    getPeriodSummary(userId, previousPeriod),
    db.transaction.groupBy({
      by: ["categoryId", "type"],
      where: { userId, date: { gte: period.start, lt: period.end } },
      _sum: { amountCents: true },
      _count: { _all: true },
    }),
    listCategoryOptions(userId),
    db.budget.findMany({
      where: { userId },
      select: { categoryId: true, amountCents: true, alertThreshold: true },
    }),
    listLargestExpenses(userId, period.start, period.end, 5),
  ]);

  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const budgetByCategory = new Map(budgets.map((budget) => [budget.categoryId, budget]));

  const rowsFor = (type: TransactionType, total: number): CategoryReportRow[] =>
    groups
      .filter((group) => group.type === type)
      .flatMap((group): CategoryReportRow[] => {
        const category = categoryById.get(group.categoryId);
        if (!category) return [];
        const amountCents = group._sum.amountCents ?? 0;
        const budget = type === "EXPENSE" ? budgetByCategory.get(group.categoryId) : undefined;
        return [
          {
            category,
            amountCents,
            transactionCount: group._count._all,
            share: total > 0 ? (amountCents / total) * 100 : 0,
            budget: budget
              ? { limitCents: budget.amountCents, alertThreshold: budget.alertThreshold }
              : null,
          },
        ];
      })
      .sort(
        (a, b) => b.amountCents - a.amountCents || a.category.name.localeCompare(b.category.name),
      );

  return {
    month,
    partial: period.partial,
    current,
    previous,
    days: daysBetween(period.start, period.end),
    previousDays: daysBetween(previousPeriod.start, previousPeriod.end),
    expenses: rowsFor("EXPENSE", current.expenseCents),
    income: rowsFor("INCOME", current.incomeCents),
    largestExpenses,
  };
}
