import "server-only";
import { Prisma, type TransactionType } from "@prisma/client";
import { cache } from "react";
import { type CategoryIcon } from "@/config/categories";
import { type CategoryColor } from "@/config/category-palette";
import { db } from "@/lib/db";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { type CreateCategoryInput, type UpdateCategoryInput } from "@/lib/validations/category";
import { type CategoryOption, type CategoryWithUsage } from "@/types/finance";

const categorySelect = {
  id: true,
  name: true,
  type: true,
  color: true,
  icon: true,
} satisfies Prisma.CategorySelect;

function toOption(
  row: Prisma.CategoryGetPayload<{ select: typeof categorySelect }>,
): CategoryOption {
  return {
    ...row,
    // Values are validated on write, so the narrowing here is safe.
    color: row.color as CategoryColor,
    icon: row.icon as CategoryIcon,
  };
}

function duplicateNameError(name: string, type: TransactionType) {
  const kind = type === "INCOME" ? "an income" : "an expense";
  return new ConflictError(`You already have ${kind} category named “${name}”.`, "name");
}

function isUniqueViolation(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/**
 * All categories of a user, expenses first, alphabetical within each type.
 * Memoized per request, so several components on a page share one query.
 */
export const listCategoryOptions = cache(async (userId: string): Promise<CategoryOption[]> => {
  const rows = await db.category.findMany({
    where: { userId },
    select: categorySelect,
    orderBy: [{ type: "desc" }, { name: "asc" }],
  });
  return rows.map(toOption);
});

/** Categories with how many transactions use them, for the management screen. */
export async function listCategoriesWithUsage(userId: string): Promise<CategoryWithUsage[]> {
  const rows = await db.category.findMany({
    where: { userId },
    select: {
      ...categorySelect,
      budget: { select: { id: true } },
      _count: { select: { transactions: true } },
    },
    orderBy: [{ type: "desc" }, { name: "asc" }],
  });
  return rows.map(({ budget, _count, ...row }) => ({
    ...toOption(row),
    transactionCount: _count.transactions,
    hasBudget: budget !== null,
  }));
}

export async function createCategory(
  userId: string,
  input: CreateCategoryInput,
): Promise<CategoryOption> {
  try {
    const row = await db.category.create({
      data: { ...input, userId },
      select: categorySelect,
    });
    return toOption(row);
  } catch (error) {
    if (isUniqueViolation(error)) throw duplicateNameError(input.name, input.type);
    throw error;
  }
}

/** Updates name, color and icon. The type never changes, so existing transactions stay valid. */
export async function updateCategory(
  userId: string,
  categoryId: string,
  input: UpdateCategoryInput,
): Promise<CategoryOption> {
  const existing = await db.category.findFirst({
    where: { id: categoryId, userId },
    select: { type: true },
  });
  if (!existing) throw new NotFoundError("That category no longer exists.");

  try {
    const row = await db.category.update({
      where: { id: categoryId },
      data: input,
      select: categorySelect,
    });
    return toOption(row);
  } catch (error) {
    if (isUniqueViolation(error)) throw duplicateNameError(input.name, existing.type);
    throw error;
  }
}

/**
 * Deletes a category. When transactions still use it, they must be moved to
 * another category of the same type (`reassignToId`) in the same database
 * transaction, so no transaction is ever left without a category.
 */
export async function deleteCategory(
  userId: string,
  categoryId: string,
  reassignToId?: string,
): Promise<{ movedTransactions: number }> {
  const category = await db.category.findFirst({
    where: { id: categoryId, userId },
    select: { id: true, type: true, _count: { select: { transactions: true } } },
  });
  if (!category) throw new NotFoundError("That category no longer exists.");

  const usage = category._count.transactions;
  if (usage === 0) {
    await db.category.delete({ where: { id: category.id } });
    return { movedTransactions: 0 };
  }

  if (!reassignToId) {
    throw new ConflictError(
      `This category is used by ${usage} ${usage === 1 ? "transaction" : "transactions"}. Choose a category to move them to.`,
    );
  }
  if (reassignToId === category.id) {
    throw new ValidationError(
      "Choose a different category to move the transactions to.",
      "reassignTo",
    );
  }

  const target = await db.category.findFirst({
    where: { id: reassignToId, userId },
    select: { type: true },
  });
  if (!target) {
    throw new ValidationError(
      "The category to move transactions to no longer exists.",
      "reassignTo",
    );
  }
  if (target.type !== category.type) {
    throw new ValidationError(
      "Transactions can only move to a category of the same type.",
      "reassignTo",
    );
  }

  const [moved] = await db.$transaction([
    db.transaction.updateMany({
      where: { userId, categoryId: category.id },
      data: { categoryId: reassignToId },
    }),
    db.category.delete({ where: { id: category.id } }),
  ]);
  return { movedTransactions: moved.count };
}
