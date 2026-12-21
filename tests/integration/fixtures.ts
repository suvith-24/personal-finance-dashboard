import { randomUUID } from "node:crypto";
import { type TransactionType } from "@prisma/client";
import { DEFAULT_CATEGORIES } from "@/config/categories";
import { parseDateOnly } from "@/lib/dates";
import { db } from "@/lib/db";
import { parseTransactionFilters, type TransactionFilters } from "@/lib/validations/transaction";

/** A YYYY-MM-DD string as the UTC date the app stores. */
export function day(value: string): Date {
  const date = parseDateOnly(value);
  if (!date) throw new Error(`Invalid test date: ${value}`);
  return date;
}

export type TestUser = Awaited<ReturnType<typeof createUser>>;

/**
 * A user with the default categories, created directly in the database. The
 * password hash is a placeholder: tests that sign in use `registerUser`.
 */
export async function createUser(overrides: { name?: string; currency?: string } = {}) {
  const user = await db.user.create({
    data: {
      name: overrides.name ?? "Test User",
      email: `${randomUUID()}@example.test`,
      passwordHash: "placeholder",
      currency: overrides.currency ?? "USD",
      categories: { createMany: { data: DEFAULT_CATEGORIES.map((category) => ({ ...category })) } },
    },
    include: { categories: true },
  });

  /** Id of one of the user's categories, by name. */
  const category = (name: string) => {
    const match = user.categories.find((candidate) => candidate.name === name);
    if (!match) throw new Error(`Test user has no category named "${name}"`);
    return match.id;
  };

  return { id: user.id, name: user.name, email: user.email, currency: user.currency, category };
}

export type TransactionSeed = {
  category: string;
  amountCents: number;
  date: string;
  type?: TransactionType;
  description?: string;
  notes?: string | null;
};

/** Inserts transactions for a user; the type defaults to EXPENSE. */
export async function addTransactions(user: TestUser, rows: TransactionSeed[]) {
  await db.transaction.createMany({
    data: rows.map((row) => ({
      userId: user.id,
      categoryId: user.category(row.category),
      type: row.type ?? "EXPENSE",
      amountCents: row.amountCents,
      date: day(row.date),
      description: row.description ?? row.category,
      notes: row.notes ?? null,
    })),
  });
}

/** Complete list filters, as the page would parse them from the URL. */
export function filters(params: Record<string, string> = {}): TransactionFilters {
  return parseTransactionFilters(params);
}
