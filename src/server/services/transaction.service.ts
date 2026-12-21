import "server-only";
import { type Prisma, type TransactionType } from "@prisma/client";
import { type CategoryIcon } from "@/config/categories";
import { type CategoryColor } from "@/config/category-palette";
import { addDays, formatDateOnly } from "@/lib/dates";
import { db } from "@/lib/db";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { type TransactionFilters, type TransactionInput } from "@/lib/validations/transaction";
import { type TransactionListItem, type TransactionPage } from "@/types/finance";

const listSelect = {
  id: true,
  type: true,
  amountCents: true,
  description: true,
  notes: true,
  date: true,
  category: { select: { id: true, name: true, color: true, icon: true } },
} satisfies Prisma.TransactionSelect;

type ListRow = Prisma.TransactionGetPayload<{ select: typeof listSelect }>;

function toListItem(row: ListRow): TransactionListItem {
  return {
    ...row,
    date: formatDateOnly(row.date),
    category: {
      ...row.category,
      color: row.category.color as CategoryColor,
      icon: row.category.icon as CategoryIcon,
    },
  };
}

/** Builds the `where` clause shared by the list, count and totals queries. */
export function buildTransactionWhere(
  userId: string,
  filters: Partial<Pick<TransactionFilters, "q" | "type" | "category" | "from" | "to">>,
): Prisma.TransactionWhereInput {
  const where: Prisma.TransactionWhereInput = { userId };
  if (filters.type) where.type = filters.type;
  if (filters.category) where.categoryId = filters.category;
  if (filters.from || filters.to) {
    where.date = {
      ...(filters.from ? { gte: filters.from } : {}),
      // `to` is inclusive for the user, so query up to the next day exclusively.
      ...(filters.to ? { lt: addDays(filters.to, 1) } : {}),
    };
  }
  if (filters.q) {
    const contains = { contains: filters.q, mode: "insensitive" as const };
    where.OR = [{ description: contains }, { notes: contains }, { category: { name: contains } }];
  }
  return where;
}

/** Stable ordering: every sort ends with unique keys so pagination never repeats rows. */
export function buildTransactionOrderBy(
  sort: TransactionFilters["sort"],
  order: TransactionFilters["order"],
): Prisma.TransactionOrderByWithRelationInput[] {
  const tiebreak: Prisma.TransactionOrderByWithRelationInput[] = [
    { date: "desc" },
    { createdAt: "desc" },
    { id: "desc" },
  ];
  switch (sort) {
    case "amount":
      return [{ amountCents: order }, ...tiebreak];
    case "description":
      return [{ description: order }, ...tiebreak];
    case "category":
      return [{ category: { name: order } }, ...tiebreak];
    case "date":
    default:
      return [{ date: order }, { createdAt: order }, { id: order }];
  }
}

export async function listTransactions(
  userId: string,
  filters: TransactionFilters,
): Promise<TransactionPage> {
  const where = buildTransactionWhere(userId, filters);

  const [totalCount, sums] = await Promise.all([
    db.transaction.count({ where }),
    db.transaction.groupBy({ by: ["type"], where, _sum: { amountCents: true } }),
  ]);

  const pageCount = Math.max(1, Math.ceil(totalCount / filters.pageSize));
  // A page beyond the end (e.g. after deleting the last row) shows the last page instead.
  const page = Math.min(filters.page, pageCount);

  const rows = await db.transaction.findMany({
    where,
    select: listSelect,
    orderBy: buildTransactionOrderBy(filters.sort, filters.order),
    skip: (page - 1) * filters.pageSize,
    take: filters.pageSize,
  });

  const sumFor = (type: TransactionType) =>
    sums.find((row) => row.type === type)?._sum.amountCents ?? 0;

  return {
    items: rows.map(toListItem),
    totalCount,
    page,
    pageSize: filters.pageSize,
    pageCount,
    totals: { incomeCents: sumFor("INCOME"), expenseCents: sumFor("EXPENSE") },
  };
}

/** Ensures the category belongs to the user and matches the transaction type. */
async function assertUsableCategory(userId: string, categoryId: string, type: TransactionType) {
  const category = await db.category.findFirst({
    where: { id: categoryId, userId },
    select: { type: true },
  });
  if (!category) throw new ValidationError("That category no longer exists.", "categoryId");
  if (category.type !== type) {
    throw new ValidationError(
      type === "INCOME"
        ? "Choose an income category for income."
        : "Choose an expense category for an expense.",
      "categoryId",
    );
  }
}

export async function createTransaction(
  userId: string,
  input: TransactionInput,
): Promise<TransactionListItem> {
  await assertUsableCategory(userId, input.categoryId, input.type);
  const row = await db.transaction.create({
    data: {
      userId,
      type: input.type,
      amountCents: input.amount,
      categoryId: input.categoryId,
      date: input.date,
      description: input.description,
      notes: input.notes ?? null,
    },
    select: listSelect,
  });
  return toListItem(row);
}

export async function updateTransaction(
  userId: string,
  transactionId: string,
  input: TransactionInput,
): Promise<TransactionListItem> {
  const existing = await db.transaction.findFirst({
    where: { id: transactionId, userId },
    select: { id: true },
  });
  if (!existing) throw new NotFoundError("That transaction no longer exists.");

  await assertUsableCategory(userId, input.categoryId, input.type);
  const row = await db.transaction.update({
    where: { id: existing.id },
    data: {
      type: input.type,
      amountCents: input.amount,
      categoryId: input.categoryId,
      date: input.date,
      description: input.description,
      notes: input.notes ?? null,
    },
    select: listSelect,
  });
  return toListItem(row);
}

export async function deleteTransaction(userId: string, transactionId: string): Promise<void> {
  // Scoping by user id means another user's id simply matches nothing.
  const { count } = await db.transaction.deleteMany({ where: { id: transactionId, userId } });
  if (count === 0) throw new NotFoundError("That transaction no longer exists.");
}

/** The user's latest transactions, newest first. */
export async function listRecentTransactions(
  userId: string,
  limit = 6,
): Promise<TransactionListItem[]> {
  const rows = await db.transaction.findMany({
    where: { userId },
    select: listSelect,
    orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    take: limit,
  });
  return rows.map(toListItem);
}

/** Upper bound for one export, to keep a single response a reasonable size. */
export const EXPORT_ROW_LIMIT = 50_000;

/** Every transaction matching the filters, in the list's order, for CSV export. */
export async function listTransactionsForExport(
  userId: string,
  filters: Pick<TransactionFilters, "q" | "type" | "category" | "from" | "to" | "sort" | "order">,
): Promise<TransactionListItem[]> {
  const rows = await db.transaction.findMany({
    where: buildTransactionWhere(userId, filters),
    select: listSelect,
    orderBy: buildTransactionOrderBy(filters.sort, filters.order),
    take: EXPORT_ROW_LIMIT,
  });
  return rows.map(toListItem);
}

/** The largest expenses in `[from, to)`, biggest first. */
export async function listLargestExpenses(
  userId: string,
  from: Date,
  to: Date,
  limit = 5,
): Promise<TransactionListItem[]> {
  const rows = await db.transaction.findMany({
    where: { userId, type: "EXPENSE", date: { gte: from, lt: to } },
    select: listSelect,
    orderBy: [{ amountCents: "desc" }, { date: "desc" }, { id: "desc" }],
    take: limit,
  });
  return rows.map(toListItem);
}
