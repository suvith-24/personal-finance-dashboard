import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseDateOnly } from "@/lib/dates";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { parseTransactionFilters, type TransactionInput } from "@/lib/validations/transaction";

const db = vi.hoisted(() => ({
  category: { findFirst: vi.fn() },
  transaction: {
    count: vi.fn(),
    groupBy: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deleteMany: vi.fn(),
  },
}));
vi.mock("@/lib/db", () => ({ db }));

const {
  buildTransactionOrderBy,
  buildTransactionWhere,
  createTransaction,
  deleteTransaction,
  listTransactions,
  updateTransaction,
} = await import("@/server/services/transaction.service");

const date = (value: string) => parseDateOnly(value)!;

const input: TransactionInput = {
  type: "EXPENSE",
  amount: 4250,
  categoryId: "cat_food",
  date: date("2026-12-01"),
  description: "Groceries",
  notes: undefined,
};

const row = {
  id: "tx_1",
  type: "EXPENSE",
  amountCents: 4250,
  description: "Groceries",
  notes: null,
  date: date("2026-12-01"),
  category: { id: "cat_food", name: "Groceries", color: "green", icon: "shopping-cart" },
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("buildTransactionWhere", () => {
  it("always scopes queries to the user", () => {
    expect(buildTransactionWhere("user_1", {})).toEqual({ userId: "user_1" });
  });

  it("treats the end date as inclusive", () => {
    const where = buildTransactionWhere("user_1", {
      from: date("2026-01-01"),
      to: date("2026-01-31"),
    });
    expect(where.date).toEqual({ gte: date("2026-01-01"), lt: date("2026-02-01") });
  });

  it("searches description, notes and category name case-insensitively", () => {
    const where = buildTransactionWhere("user_1", { q: "Coffee", type: "EXPENSE", category: "c1" });
    const contains = { contains: "Coffee", mode: "insensitive" };
    expect(where).toEqual({
      userId: "user_1",
      type: "EXPENSE",
      categoryId: "c1",
      OR: [{ description: contains }, { notes: contains }, { category: { name: contains } }],
    });
  });
});

describe("buildTransactionOrderBy", () => {
  it("ends every ordering with unique keys for stable pagination", () => {
    for (const sort of ["date", "amount", "description", "category"] as const) {
      const orderBy = buildTransactionOrderBy(sort, "asc");
      expect(orderBy.at(-1)).toHaveProperty("id");
    }
  });

  it("sorts by the related category name", () => {
    expect(buildTransactionOrderBy("category", "asc")[0]).toEqual({ category: { name: "asc" } });
  });
});

describe("listTransactions", () => {
  it("returns a page with totals for all matching rows and serialized dates", async () => {
    db.transaction.count.mockResolvedValue(45);
    db.transaction.groupBy.mockResolvedValue([
      { type: "INCOME", _sum: { amountCents: 500000 } },
      { type: "EXPENSE", _sum: { amountCents: 123450 } },
    ]);
    db.transaction.findMany.mockResolvedValue([row]);

    const page = await listTransactions("user_1", parseTransactionFilters({ page: "2" }));

    expect(page).toMatchObject({
      totalCount: 45,
      page: 2,
      pageSize: 20,
      pageCount: 3,
      totals: { incomeCents: 500000, expenseCents: 123450 },
    });
    expect(page.items[0]!.date).toBe("2026-12-01");
    expect(db.transaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 20, take: 20 }),
    );
  });

  it("clamps a page past the end to the last page", async () => {
    db.transaction.count.mockResolvedValue(21);
    db.transaction.groupBy.mockResolvedValue([]);
    db.transaction.findMany.mockResolvedValue([]);

    const page = await listTransactions("user_1", parseTransactionFilters({ page: "9" }));

    expect(page.page).toBe(2);
    expect(page.totals).toEqual({ incomeCents: 0, expenseCents: 0 });
    expect(db.transaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 20, take: 20 }),
    );
  });
});

describe("createTransaction", () => {
  it("creates a transaction in one of the user's categories", async () => {
    db.category.findFirst.mockResolvedValue({ type: "EXPENSE" });
    db.transaction.create.mockResolvedValue(row);

    const created = await createTransaction("user_1", input);

    expect(db.category.findFirst).toHaveBeenCalledWith({
      where: { id: "cat_food", userId: "user_1" },
      select: { type: true },
    });
    expect(db.transaction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: "user_1", amountCents: 4250, notes: null }),
      }),
    );
    expect(created.date).toBe("2026-12-01");
  });

  it("rejects a category that belongs to someone else", async () => {
    db.category.findFirst.mockResolvedValue(null);

    await expect(createTransaction("user_1", input)).rejects.toMatchObject({
      constructor: ValidationError,
      field: "categoryId",
    });
    expect(db.transaction.create).not.toHaveBeenCalled();
  });

  it("rejects a category of the other type", async () => {
    db.category.findFirst.mockResolvedValue({ type: "INCOME" });

    await expect(createTransaction("user_1", input)).rejects.toThrow(
      "Choose an expense category for an expense.",
    );
  });
});

describe("updateTransaction", () => {
  it("does not update another user's transaction", async () => {
    db.transaction.findFirst.mockResolvedValue(null);

    await expect(updateTransaction("user_1", "tx_other", input)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(db.transaction.update).not.toHaveBeenCalled();
  });
});

describe("deleteTransaction", () => {
  it("deletes only within the user's own transactions", async () => {
    db.transaction.deleteMany.mockResolvedValue({ count: 1 });

    await deleteTransaction("user_1", "tx_1");

    expect(db.transaction.deleteMany).toHaveBeenCalledWith({
      where: { id: "tx_1", userId: "user_1" },
    });
  });

  it("reports a missing transaction", async () => {
    db.transaction.deleteMany.mockResolvedValue({ count: 0 });

    await expect(deleteTransaction("user_1", "tx_gone")).rejects.toBeInstanceOf(NotFoundError);
  });
});
