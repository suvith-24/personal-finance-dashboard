import "server-only";
import { Prisma } from "@prisma/client";
import { cache } from "react";
import { getBudgetProgress, type BudgetAlert } from "@/lib/budgets";
import { addMonths, monthRange, startOfMonth, toMonthKey, type MonthKey } from "@/lib/dates";
import { db } from "@/lib/db";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { type BudgetLimitInput, type CreateBudgetInput } from "@/lib/validations/budget";
import { type BudgetWithSpending, type CategoryOption } from "@/types/finance";

const budgetSelect = {
  id: true,
  amountCents: true,
  alertThreshold: true,
  category: { select: { id: true, name: true, type: true, color: true, icon: true } },
} satisfies Prisma.BudgetSelect;

/**
 * Every budget of the user with its spending in `month`. Cached per request,
 * since the header's alerts and the page body can both ask for the same month.
 */
export const listBudgetsWithSpending = cache(
  async (userId: string, month: MonthKey): Promise<BudgetWithSpending[]> => {
    const { start, end } = monthRange(month);
    const [budgets, spending] = await Promise.all([
      db.budget.findMany({ where: { userId }, select: budgetSelect }),
      db.transaction.groupBy({
        by: ["categoryId"],
        where: { userId, type: "EXPENSE", date: { gte: start, lt: end } },
        _sum: { amountCents: true },
        _count: { _all: true },
      }),
    ]);
    const spentBy = new Map(spending.map((row) => [row.categoryId, row]));

    return budgets
      .map((budget) => {
        const spent = spentBy.get(budget.category.id);
        return {
          id: budget.id,
          category: budget.category as CategoryOption,
          limitCents: budget.amountCents,
          alertThreshold: budget.alertThreshold,
          spentCents: spent?._sum.amountCents ?? 0,
          transactionCount: spent?._count._all ?? 0,
        };
      })
      .sort(
        (a, b) =>
          b.spentCents / b.limitCents - a.spentCents / a.limitCents ||
          a.category.name.localeCompare(b.category.name),
      );
  },
);

/** Budgets that are nearing or over their limit in the current month, worst first. */
export async function listBudgetAlerts(userId: string, today: Date): Promise<BudgetAlert[]> {
  const month = toMonthKey(today);
  const budgets = await listBudgetsWithSpending(userId, month);
  return budgets.flatMap((budget): BudgetAlert[] => {
    const { status } = getBudgetProgress({ ...budget, alertThreshold: budget.alertThreshold });
    if (status === "on-track") return [];
    return [
      {
        level: status,
        categoryName: budget.category.name,
        spentCents: budget.spentCents,
        limitCents: budget.limitCents,
        month,
      },
    ];
  });
}

async function assertBudgetableCategory(userId: string, categoryId: string) {
  const category = await db.category.findFirst({
    where: { id: categoryId, userId },
    select: { name: true, type: true },
  });
  if (!category) throw new ValidationError("That category no longer exists.", "categoryId");
  if (category.type !== "EXPENSE") {
    throw new ValidationError("Budgets can only be set for expense categories.", "categoryId");
  }
  return category;
}

export async function createBudget(userId: string, input: CreateBudgetInput) {
  const category = await assertBudgetableCategory(userId, input.categoryId);
  try {
    await db.budget.create({
      data: {
        userId,
        categoryId: input.categoryId,
        amountCents: input.amount,
        alertThreshold: input.alertThreshold,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError(`${category.name} already has a budget.`, "categoryId");
    }
    throw error;
  }
  return { categoryName: category.name };
}

export async function updateBudget(userId: string, budgetId: string, input: BudgetLimitInput) {
  const { count } = await db.budget.updateMany({
    where: { id: budgetId, userId },
    data: { amountCents: input.amount, alertThreshold: input.alertThreshold },
  });
  if (count === 0) throw new NotFoundError("That budget no longer exists.");
}

export async function deleteBudget(userId: string, budgetId: string) {
  const { count } = await db.budget.deleteMany({ where: { id: budgetId, userId } });
  if (count === 0) throw new NotFoundError("That budget no longer exists.");
}

export type BudgetSnapshot = {
  categoryName: string;
  limitCents: number;
  alertThreshold: number;
  spentCents: number;
  month: MonthKey;
};

/**
 * The budget of a category with its spending in the month containing `date`,
 * or `null` when the category has no budget. Taken before and after a change
 * to a transaction to tell whether it crossed an alert level.
 */
export async function getBudgetSnapshot(
  userId: string,
  categoryId: string,
  date: Date,
): Promise<BudgetSnapshot | null> {
  const budget = await db.budget.findFirst({
    where: { userId, categoryId },
    select: { amountCents: true, alertThreshold: true, category: { select: { name: true } } },
  });
  if (!budget) return null;

  const start = startOfMonth(date);
  const spent = await db.transaction.aggregate({
    where: { userId, categoryId, type: "EXPENSE", date: { gte: start, lt: addMonths(start, 1) } },
    _sum: { amountCents: true },
  });
  return {
    categoryName: budget.category.name,
    limitCents: budget.amountCents,
    alertThreshold: budget.alertThreshold,
    spentCents: spent._sum.amountCents ?? 0,
    month: toMonthKey(start),
  };
}
