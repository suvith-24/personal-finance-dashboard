import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { type TransactionInput } from "@/lib/validations/transaction";
import {
  createTransaction,
  deleteTransaction,
  listLargestExpenses,
  listTransactions,
  listTransactionsForExport,
  updateTransaction,
} from "@/server/services/transaction.service";
import { addTransactions, createUser, day, filters } from "./fixtures";

/** Service input as the form schema produces it; `notes` is optional. */
function input(
  values: Omit<TransactionInput, "notes" | "date"> & { date: string; notes?: string },
): TransactionInput {
  return { ...values, date: day(values.date), notes: values.notes };
}

describe("transaction service", () => {
  it("creates, updates and deletes a transaction", async () => {
    const user = await createUser();

    const created = await createTransaction(
      user.id,
      input({
        type: "EXPENSE",
        amount: 4_250,
        categoryId: user.category("Groceries"),
        date: "2026-12-03",
        description: "Weekly shop",
        notes: "Market",
      }),
    );
    expect(created).toMatchObject({
      type: "EXPENSE",
      amountCents: 4_250,
      date: "2026-12-03",
      description: "Weekly shop",
      notes: "Market",
      category: { name: "Groceries" },
    });

    const updated = await updateTransaction(
      user.id,
      created.id,
      input({
        type: "INCOME",
        amount: 90_000,
        categoryId: user.category("Freelance"),
        date: "2026-12-04",
        description: "Logo design",
      }),
    );
    expect(updated).toMatchObject({
      type: "INCOME",
      amountCents: 90_000,
      date: "2026-12-04",
      notes: null,
      category: { name: "Freelance" },
    });

    await deleteTransaction(user.id, created.id);
    expect(await db.transaction.count({ where: { userId: user.id } })).toBe(0);
  });

  it("stores calendar dates without shifting them across time zones", async () => {
    const user = await createUser();
    await createTransaction(
      user.id,
      input({
        type: "EXPENSE",
        amount: 100,
        categoryId: user.category("Dining Out"),
        date: "2026-01-01",
        description: "New year brunch",
      }),
    );
    const [row] = await db.$queryRaw<{ date: string }[]>`
      SELECT to_char("date", 'YYYY-MM-DD') AS "date" FROM "transactions" WHERE "userId" = ${user.id}`;
    expect(row?.date).toBe("2026-01-01");
  });

  it("only accepts the user's own categories of the matching type", async () => {
    const user = await createUser();
    const other = await createUser();
    const base = { amount: 1_000, date: "2026-12-01", description: "Test" };

    await expect(
      createTransaction(
        user.id,
        input({
          ...base,
          type: "EXPENSE",
          categoryId: other.category("Groceries"),
        }),
      ),
    ).rejects.toMatchObject({
      name: ValidationError.name,
      field: "categoryId",
      message: "That category no longer exists.",
    });
    await expect(
      createTransaction(
        user.id,
        input({ ...base, type: "EXPENSE", categoryId: user.category("Salary") }),
      ),
    ).rejects.toMatchObject({
      field: "categoryId",
      message: "Choose an expense category for an expense.",
    });
    await expect(
      createTransaction(
        user.id,
        input({ ...base, type: "INCOME", categoryId: user.category("Housing") }),
      ),
    ).rejects.toMatchObject({
      field: "categoryId",
      message: "Choose an income category for income.",
    });

    expect(await db.transaction.count()).toBe(0);
  });

  it("never reads or changes another user's transactions", async () => {
    const owner = await createUser();
    const intruder = await createUser();
    const transaction = await createTransaction(
      owner.id,
      input({
        type: "EXPENSE",
        amount: 5_000,
        categoryId: owner.category("Shopping"),
        date: "2026-12-10",
        description: "Headphones",
      }),
    );

    await expect(
      updateTransaction(
        intruder.id,
        transaction.id,
        input({
          type: "EXPENSE",
          amount: 1,
          categoryId: intruder.category("Shopping"),
          date: "2026-12-10",
          description: "Changed",
        }),
      ),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(deleteTransaction(intruder.id, transaction.id)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect((await listTransactions(intruder.id, filters())).totalCount).toBe(0);

    const unchanged = await db.transaction.findUniqueOrThrow({ where: { id: transaction.id } });
    expect(unchanged).toMatchObject({ amountCents: 5_000, description: "Headphones" });
  });
});

describe("listing transactions", () => {
  async function seededUser() {
    const user = await createUser();
    await addTransactions(user, [
      { category: "Salary", type: "INCOME", amountCents: 500_000, date: "2026-11-28" },
      {
        category: "Groceries",
        amountCents: 8_420,
        date: "2026-11-30",
        description: "Farmers market",
      },
      {
        category: "Groceries",
        amountCents: 12_000,
        date: "2026-12-01",
        description: "Supermarket",
      },
      {
        category: "Dining Out",
        amountCents: 3_150,
        date: "2026-12-01",
        description: "Pizza night",
        notes: "With the MARKET team",
      },
      { category: "Housing", amountCents: 165_000, date: "2026-12-01", description: "Rent" },
      { category: "Utilities", amountCents: 6_000, date: "2026-12-15", description: "Electricity" },
      { category: "Freelance", type: "INCOME", amountCents: 75_000, date: "2026-12-20" },
    ]);
    return user;
  }

  it("searches descriptions, notes and category names, ignoring case", async () => {
    const user = await seededUser();

    // Matches two descriptions ("Supermarket", "Farmers market") and one note ("MARKET team").
    const market = await listTransactions(user.id, filters({ q: "market" }));
    expect(market.items.map((item) => item.description).sort()).toEqual([
      "Farmers market",
      "Pizza night",
      "Supermarket",
    ]);

    const byCategory = await listTransactions(user.id, filters({ q: "groceries" }));
    expect(byCategory.totalCount).toBe(2);
  });

  it("filters by type, category and an inclusive date range", async () => {
    const user = await seededUser();

    const december = await listTransactions(
      user.id,
      filters({ type: "EXPENSE", from: "2026-12-01", to: "2026-12-15" }),
    );
    expect(december.totalCount).toBe(4);
    expect(december.totals).toEqual({ incomeCents: 0, expenseCents: 186_150 });

    const groceries = await listTransactions(
      user.id,
      filters({ category: user.category("Groceries") }),
    );
    expect(groceries.items.map((item) => item.amountCents)).toEqual([12_000, 8_420]);
  });

  it("sorts by amount and pages through every row exactly once", async () => {
    const user = await seededUser();
    const seen: number[] = [];

    for (let page = 1; page <= 3; page++) {
      const result = await listTransactions(
        user.id,
        filters({ sort: "amount", order: "asc", pageSize: "10", page: String(page) }),
      );
      // pageSize is validated against the allowed sizes; 10 is the smallest.
      expect(result.pageSize).toBe(10);
      if (page > result.pageCount) break;
      seen.push(...result.items.map((item) => item.amountCents));
    }

    expect(seen).toEqual([3_150, 6_000, 8_420, 12_000, 75_000, 165_000, 500_000]);
  });

  it("reports totals across all pages and shows the last page for a page past the end", async () => {
    const user = await seededUser();

    const result = await listTransactions(user.id, filters({ page: "99" }));

    expect(result.page).toBe(result.pageCount);
    expect(result.totalCount).toBe(7);
    expect(result.totals).toEqual({ incomeCents: 575_000, expenseCents: 194_570 });
  });

  it("exports every matching row in list order, without paging", async () => {
    const user = await seededUser();

    const rows = await listTransactionsForExport(
      user.id,
      filters({ type: "EXPENSE", sort: "amount", order: "desc" }),
    );

    expect(rows.map((row) => row.amountCents)).toEqual([165_000, 12_000, 8_420, 6_000, 3_150]);
  });

  it("finds the largest expenses in a period", async () => {
    const user = await seededUser();

    const largest = await listLargestExpenses(user.id, day("2026-12-01"), day("2027-01-01"), 2);

    expect(largest.map((row) => row.description)).toEqual(["Rent", "Supermarket"]);
  });
});
