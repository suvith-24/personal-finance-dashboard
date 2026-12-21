import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  budget: { findMany: vi.fn() },
  category: { findMany: vi.fn() },
  transaction: { groupBy: vi.fn(), findMany: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ db }));

const { getMonthlyReport } = await import("@/server/services/report.service");

const today = new Date(Date.UTC(2026, 11, 21));
type GroupByArgs = { by: string[]; where: { date: { gte: Date; lt: Date } } };

beforeEach(() => {
  vi.clearAllMocks();
  db.category.findMany.mockResolvedValue([
    { id: "c_rent", name: "Housing", type: "EXPENSE", color: "blue", icon: "home" },
    { id: "c_food", name: "Groceries", type: "EXPENSE", color: "green", icon: "shopping-cart" },
    { id: "c_salary", name: "Salary", type: "INCOME", color: "aqua", icon: "briefcase" },
  ]);
  db.budget.findMany.mockResolvedValue([
    { categoryId: "c_food", amountCents: 60_000, alertThreshold: 80 },
  ]);
  db.transaction.findMany.mockResolvedValue([]);
  db.transaction.groupBy.mockImplementation(async (args: GroupByArgs) => {
    if (args.by.includes("categoryId")) {
      return [
        {
          categoryId: "c_food",
          type: "EXPENSE",
          _sum: { amountCents: 50_000 },
          _count: { _all: 6 },
        },
        {
          categoryId: "c_rent",
          type: "EXPENSE",
          _sum: { amountCents: 150_000 },
          _count: { _all: 1 },
        },
        {
          categoryId: "c_salary",
          type: "INCOME",
          _sum: { amountCents: 500_000 },
          _count: { _all: 1 },
        },
      ];
    }
    const isCurrent = args.where.date.gte.getUTCMonth() === 11;
    return isCurrent
      ? [
          { type: "INCOME", _sum: { amountCents: 500_000 }, _count: { _all: 1 } },
          { type: "EXPENSE", _sum: { amountCents: 200_000 }, _count: { _all: 7 } },
        ]
      : [{ type: "EXPENSE", _sum: { amountCents: 180_000 }, _count: { _all: 9 } }];
  });
});

describe("getMonthlyReport", () => {
  it("covers month to date while the month is in progress", async () => {
    const report = await getMonthlyReport("user_1", "2026-12", today);

    expect(report.partial).toBe(true);
    expect(report.days).toBe(21);
    expect(report.previousDays).toBe(21);
    expect(report.previous.label).toBe("Nov 1–21");
    expect(report.current).toMatchObject({ incomeCents: 500_000, expenseCents: 200_000 });

    const breakdownCall = db.transaction.groupBy.mock.calls
      .map(([args]) => args as GroupByArgs)
      .find((args) => args.by.includes("categoryId"))!;
    expect(breakdownCall.where.date.lt.toISOString()).toBe("2026-12-22T00:00:00.000Z");
  });

  it("lists every category with its share, largest first, and budgets for expenses", async () => {
    const report = await getMonthlyReport("user_1", "2026-12", today);

    expect(report.expenses).toEqual([
      expect.objectContaining({
        category: expect.objectContaining({ name: "Housing" }),
        amountCents: 150_000,
        share: 75,
        budget: null,
      }),
      expect.objectContaining({
        category: expect.objectContaining({ name: "Groceries" }),
        amountCents: 50_000,
        transactionCount: 6,
        share: 25,
        budget: { limitCents: 60_000, alertThreshold: 80 },
      }),
    ]);
    expect(report.income).toEqual([
      expect.objectContaining({
        category: expect.objectContaining({ name: "Salary" }),
        share: 100,
        budget: null,
      }),
    ]);
  });

  it("covers the whole month for a past month", async () => {
    const report = await getMonthlyReport("user_1", "2026-02", today);

    expect(report.partial).toBe(false);
    expect(report.days).toBe(28);
    expect(report.previousDays).toBe(31);
    expect(report.previous.label).toBe("Jan");
  });

  it("asks for the five largest expenses of the period", async () => {
    await getMonthlyReport("user_1", "2026-12", today);

    expect(db.transaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: "user_1", type: "EXPENSE" }),
        take: 5,
      }),
    );
  });
});
