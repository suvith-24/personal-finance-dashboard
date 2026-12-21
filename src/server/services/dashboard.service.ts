import "server-only";
import { type TransactionType } from "@prisma/client";
import {
  buildMonthlySeries,
  getCurrentPeriod,
  getPreviousPeriod,
  rankCategories,
  type Period,
} from "@/lib/analytics";
import { addMonths, formatDateOnly, lastNMonths, parseMonthKey, type MonthKey } from "@/lib/dates";
import { db } from "@/lib/db";
import { type CategorySpending, type DashboardData, type PeriodSummary } from "@/types/finance";
import { listBudgetsWithSpending } from "./budget.service";
import { listCategoryOptions } from "./category.service";
import { listRecentTransactions } from "./transaction.service";

const TREND_MONTHS = 12;
const TOP_CATEGORIES = 6;

type MonthlyRow = { month: string; type: TransactionType; total: bigint; count: number };

/**
 * Income and expense totals per calendar month, aggregated in the database so
 * the cost does not grow with the number of transactions sent to the server.
 */
async function getMonthlyRows(userId: string, start: Date, end: Date) {
  const rows = await db.$queryRaw<MonthlyRow[]>`
    SELECT to_char("date", 'YYYY-MM') AS "month",
           "type",
           SUM("amountCents")::bigint AS "total",
           COUNT(*)::int AS "count"
    FROM "transactions"
    WHERE "userId" = ${userId}
      AND "date" >= ${formatDateOnly(start)}::date
      AND "date" < ${formatDateOnly(end)}::date
    GROUP BY 1, 2`;
  return rows.map((row) => ({
    month: row.month,
    type: row.type,
    totalCents: Number(row.total),
    count: row.count,
  }));
}

/** Income, expense and count totals for a period. */
export async function getPeriodSummary(userId: string, period: Period): Promise<PeriodSummary> {
  const groups = await db.transaction.groupBy({
    by: ["type"],
    where: { userId, date: { gte: period.start, lt: period.end } },
    _sum: { amountCents: true },
    _count: { _all: true },
  });
  const sumFor = (type: TransactionType) =>
    groups.find((group) => group.type === type)?._sum.amountCents ?? 0;
  return {
    label: period.label,
    incomeCents: sumFor("INCOME"),
    expenseCents: sumFor("EXPENSE"),
    transactionCount: groups.reduce((sum, group) => sum + group._count._all, 0),
  };
}

async function getCategorySpending(
  userId: string,
  start: Date,
  end: Date,
): Promise<CategorySpending[]> {
  const [groups, categories] = await Promise.all([
    db.transaction.groupBy({
      by: ["categoryId"],
      where: { userId, type: "EXPENSE", date: { gte: start, lt: end } },
      _sum: { amountCents: true },
      _count: { _all: true },
    }),
    listCategoryOptions(userId),
  ]);
  const byId = new Map(categories.map((category) => [category.id, category]));

  const ranked = rankCategories(
    groups.map((group) => ({
      categoryId: group.categoryId,
      amountCents: group._sum.amountCents ?? 0,
      transactionCount: group._count._all,
    })),
    TOP_CATEGORIES,
  );

  return ranked.flatMap((entry): CategorySpending[] => {
    if (entry.kind === "other") return [entry];
    const category = byId.get(entry.categoryId);
    if (!category) return [];
    return [
      {
        kind: "category",
        categoryId: entry.categoryId,
        name: category.name,
        color: category.color,
        icon: category.icon,
        amountCents: entry.amountCents,
        transactionCount: entry.transactionCount,
        share: entry.share,
      },
    ];
  });
}

/** Everything the dashboard shows for one month, fetched in parallel. */
export async function getDashboardData(
  userId: string,
  month: MonthKey,
  today: Date,
): Promise<DashboardData> {
  const monthStart = parseMonthKey(month);
  if (!monthStart) throw new RangeError(`Invalid month key: ${month}`);
  const monthEnd = addMonths(monthStart, 1);
  const months = lastNMonths(TREND_MONTHS, monthStart);
  const trendStart = parseMonthKey(months[0]!)!;

  const currentPeriod = getCurrentPeriod(month, today);
  const previousPeriod = getPreviousPeriod(month, today);

  const [monthlyRows, current, previous, spending, recent, budgets] = await Promise.all([
    getMonthlyRows(userId, trendStart, monthEnd),
    getPeriodSummary(userId, currentPeriod),
    getPeriodSummary(userId, previousPeriod),
    getCategorySpending(userId, monthStart, monthEnd),
    listRecentTransactions(userId, 6),
    listBudgetsWithSpending(userId, month),
  ]);

  return {
    month,
    partial: currentPeriod.partial,
    monthly: buildMonthlySeries(months, monthlyRows),
    current,
    previous,
    spending,
    recent,
    budgets,
  };
}
