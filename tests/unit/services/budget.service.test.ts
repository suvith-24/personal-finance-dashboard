import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";

const db = vi.hoisted(() => ({
  budget: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
    deleteMany: vi.fn(),
  },
  category: { findFirst: vi.fn() },
  transaction: { groupBy: vi.fn(), aggregate: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ db }));

const {
  createBudget,
  deleteBudget,
  getBudgetSnapshot,
  listBudgetAlerts,
  listBudgetsWithSpending,
  updateBudget,
} = await import("@/server/services/budget.service");

const category = (id: string, name: string) => ({
  id,
  name,
  type: "EXPENSE",
  color: "green",
  icon: "shopping-cart",
});

beforeEach(() => {
  vi.clearAllMocks();
  db.budget.findMany.mockResolvedValue([
    {
      id: "b_food",
      amountCents: 60_000,
      alertThreshold: 80,
      category: category("c_food", "Groceries"),
    },
    {
      id: "b_fun",
      amountCents: 15_000,
      alertThreshold: 75,
      category: category("c_fun", "Entertainment"),
    },
    {
      id: "b_bus",
      amountCents: 25_000,
      alertThreshold: 80,
      category: category("c_bus", "Transport"),
    },
  ]);
  db.transaction.groupBy.mockResolvedValue([
    { categoryId: "c_food", _sum: { amountCents: 50_000 }, _count: { _all: 6 } },
    { categoryId: "c_fun", _sum: { amountCents: 19_970 }, _count: { _all: 3 } },
    { categoryId: "c_other", _sum: { amountCents: 9_999 }, _count: { _all: 1 } },
  ]);
});

describe("listBudgetsWithSpending", () => {
  it("joins each budget with its month's spending, most used first", async () => {
    const budgets = await listBudgetsWithSpending("user_1", "2026-12");

    expect(budgets.map((budget) => [budget.category.name, budget.spentCents])).toEqual([
      ["Entertainment", 19_970],
      ["Groceries", 50_000],
      ["Transport", 0],
    ]);
    expect(budgets[1]).toMatchObject({
      id: "b_food",
      limitCents: 60_000,
      alertThreshold: 80,
      transactionCount: 6,
    });

    const [{ where }] = db.transaction.groupBy.mock.calls[0] as [
      { where: { userId: string; type: string; date: { gte: Date; lt: Date } } },
    ];
    expect(where.userId).toBe("user_1");
    expect(where.type).toBe("EXPENSE");
    expect(where.date.gte.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(where.date.lt.toISOString()).toBe("2027-01-01T00:00:00.000Z");
    expect(db.budget.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user_1" } }),
    );
  });
});

describe("listBudgetAlerts", () => {
  it("returns budgets near or over their limit this month", async () => {
    const alerts = await listBudgetAlerts("user_2", new Date(Date.UTC(2026, 11, 21)));

    expect(alerts).toEqual([
      {
        level: "exceeded",
        categoryName: "Entertainment",
        spentCents: 19_970,
        limitCents: 15_000,
        month: "2026-12",
      },
      {
        level: "warning",
        categoryName: "Groceries",
        spentCents: 50_000,
        limitCents: 60_000,
        month: "2026-12",
      },
    ]);
  });
});

describe("createBudget", () => {
  const input = { categoryId: "c_food", amount: 60_000, alertThreshold: 80 };

  it("creates a budget for one of the user's expense categories", async () => {
    db.category.findFirst.mockResolvedValue({ name: "Groceries", type: "EXPENSE" });
    db.budget.create.mockResolvedValue({});

    expect(await createBudget("user_1", input)).toEqual({ categoryName: "Groceries" });
    expect(db.category.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "c_food", userId: "user_1" } }),
    );
    expect(db.budget.create).toHaveBeenCalledWith({
      data: { userId: "user_1", categoryId: "c_food", amountCents: 60_000, alertThreshold: 80 },
    });
  });

  it("rejects missing and income categories", async () => {
    db.category.findFirst.mockResolvedValueOnce(null);
    await expect(createBudget("user_1", input)).rejects.toThrow(ValidationError);

    db.category.findFirst.mockResolvedValueOnce({ name: "Salary", type: "INCOME" });
    await expect(createBudget("user_1", input)).rejects.toMatchObject({
      message: "Budgets can only be set for expense categories.",
      field: "categoryId",
    });
    expect(db.budget.create).not.toHaveBeenCalled();
  });

  it("explains that a category can only have one budget", async () => {
    db.category.findFirst.mockResolvedValue({ name: "Groceries", type: "EXPENSE" });
    db.budget.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "test",
      }),
    );

    const error = await createBudget("user_1", input).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ConflictError);
    expect(error).toMatchObject({
      message: "Groceries already has a budget.",
      field: "categoryId",
    });
  });
});

describe("updateBudget and deleteBudget", () => {
  it("only change the user's own budgets", async () => {
    db.budget.updateMany.mockResolvedValue({ count: 1 });
    await updateBudget("user_1", "b_food", { amount: 70_000, alertThreshold: 90 });
    expect(db.budget.updateMany).toHaveBeenCalledWith({
      where: { id: "b_food", userId: "user_1" },
      data: { amountCents: 70_000, alertThreshold: 90 },
    });

    db.budget.deleteMany.mockResolvedValue({ count: 1 });
    await deleteBudget("user_1", "b_food");
    expect(db.budget.deleteMany).toHaveBeenCalledWith({
      where: { id: "b_food", userId: "user_1" },
    });
  });

  it("report a budget that no longer exists", async () => {
    db.budget.updateMany.mockResolvedValue({ count: 0 });
    db.budget.deleteMany.mockResolvedValue({ count: 0 });

    await expect(
      updateBudget("user_1", "b_gone", { amount: 1, alertThreshold: 80 }),
    ).rejects.toThrow(NotFoundError);
    await expect(deleteBudget("user_1", "b_gone")).rejects.toThrow(NotFoundError);
  });
});

describe("getBudgetSnapshot", () => {
  it("returns the budget and the spending in the transaction's month", async () => {
    db.budget.findFirst.mockResolvedValue({
      amountCents: 60_000,
      alertThreshold: 80,
      category: { name: "Groceries" },
    });
    db.transaction.aggregate.mockResolvedValue({ _sum: { amountCents: 30_127 } });

    expect(await getBudgetSnapshot("user_1", "c_food", new Date(Date.UTC(2026, 1, 14)))).toEqual({
      categoryName: "Groceries",
      limitCents: 60_000,
      alertThreshold: 80,
      spentCents: 30_127,
      month: "2026-02",
    });
    const [{ where }] = db.transaction.aggregate.mock.calls[0] as [
      { where: { date: { gte: Date; lt: Date } } },
    ];
    expect(where.date.gte.toISOString()).toBe("2026-02-01T00:00:00.000Z");
    expect(where.date.lt.toISOString()).toBe("2026-03-01T00:00:00.000Z");
  });

  it("returns null when the category has no budget", async () => {
    db.budget.findFirst.mockResolvedValue(null);
    expect(await getBudgetSnapshot("user_1", "c_rent", new Date())).toBeNull();
    expect(db.transaction.aggregate).not.toHaveBeenCalled();
  });
});
