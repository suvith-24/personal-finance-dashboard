import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  budget: { findMany: vi.fn() },
  category: { findMany: vi.fn() },
  transaction: { groupBy: vi.fn(), findMany: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ db }));

const { getDashboardData } = await import("@/server/services/dashboard.service");

const today = new Date(Date.UTC(2026, 11, 21));

const categories = [
  { id: "c_rent", name: "Housing", type: "EXPENSE", color: "blue", icon: "home" },
  { id: "c_food", name: "Groceries", type: "EXPENSE", color: "green", icon: "shopping-cart" },
  { id: "c_salary", name: "Salary", type: "INCOME", color: "aqua", icon: "briefcase" },
];

type GroupByArgs = { by: string[]; where: { date: { gte: Date; lt: Date } } };

beforeEach(() => {
  vi.clearAllMocks();
  db.category.findMany.mockResolvedValue(categories);
  db.transaction.findMany.mockResolvedValue([]);
  db.budget.findMany.mockResolvedValue([]);
  db.$queryRaw.mockResolvedValue([
    { month: "2026-11", type: "INCOME", total: 500000n, count: 2 },
    { month: "2026-11", type: "EXPENSE", total: 300000n, count: 20 },
    { month: "2026-12", type: "INCOME", total: 450000n, count: 2 },
    { month: "2026-12", type: "EXPENSE", total: 210000n, count: 14 },
  ]);
  db.transaction.groupBy.mockImplementation(async (args: GroupByArgs) => {
    if (args.by[0] === "categoryId") {
      return [
        { categoryId: "c_food", _sum: { amountCents: 60000 }, _count: { _all: 9 } },
        { categoryId: "c_rent", _sum: { amountCents: 150000 }, _count: { _all: 1 } },
        // A category deleted between the two queries is left out.
        { categoryId: "c_gone", _sum: { amountCents: 100 }, _count: { _all: 1 } },
      ];
    }
    const isCurrent = args.where.date.gte.getUTCMonth() === 11;
    return isCurrent
      ? [
          { type: "INCOME", _sum: { amountCents: 450000 }, _count: { _all: 2 } },
          { type: "EXPENSE", _sum: { amountCents: 210000 }, _count: { _all: 14 } },
        ]
      : [{ type: "EXPENSE", _sum: { amountCents: 190000 }, _count: { _all: 12 } }];
  });
});

describe("getDashboardData", () => {
  it("builds a 12-month series ending with the selected month", async () => {
    const data = await getDashboardData("user_1", "2026-12", today);

    expect(data.monthly).toHaveLength(12);
    expect(data.monthly[0]?.month).toBe("2026-01");
    expect(data.monthly.at(-1)).toEqual({
      month: "2026-12",
      incomeCents: 450000,
      expenseCents: 210000,
      transactionCount: 16,
    });
    expect(data.monthly[0]).toEqual({
      month: "2026-01",
      incomeCents: 0,
      expenseCents: 0,
      transactionCount: 0,
    });
  });

  it("compares month to date with the same days of the previous month", async () => {
    const data = await getDashboardData("user_1", "2026-12", today);

    expect(data.partial).toBe(true);
    expect(data.current).toEqual({
      label: "Month to date",
      incomeCents: 450000,
      expenseCents: 210000,
      transactionCount: 16,
    });
    expect(data.previous).toEqual({
      label: "Nov 1–21",
      incomeCents: 0,
      expenseCents: 190000,
      transactionCount: 12,
    });

    const periodCalls = db.transaction.groupBy.mock.calls
      .map(([args]) => args as GroupByArgs)
      .filter((args) => args.by[0] === "type");
    const ranges = periodCalls.map((args) => [
      args.where.date.gte.toISOString().slice(0, 10),
      args.where.date.lt.toISOString().slice(0, 10),
    ]);
    expect(ranges).toContainEqual(["2026-12-01", "2026-12-22"]);
    expect(ranges).toContainEqual(["2026-11-01", "2026-11-22"]);
  });

  it("ranks spending by category with names and shares", async () => {
    const data = await getDashboardData("user_1", "2026-12", today);

    expect(data.spending.map((item) => item.kind === "category" && item.name)).toEqual([
      "Housing",
      "Groceries",
    ]);
    expect(data.spending[0]).toMatchObject({
      kind: "category",
      categoryId: "c_rent",
      amountCents: 150000,
      transactionCount: 1,
      color: "blue",
      icon: "home",
    });
  });

  it("scopes every query to the user", async () => {
    await getDashboardData("user_1", "2026-12", today);

    for (const [args] of db.transaction.groupBy.mock.calls) {
      expect((args as { where: { userId: string } }).where.userId).toBe("user_1");
    }
    expect(db.transaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user_1" }, take: 6 }),
    );
    // The raw query carries the user id as a bound parameter, never inlined.
    const [strings, ...values] = db.$queryRaw.mock.calls[0] as [TemplateStringsArray, ...unknown[]];
    expect(strings.join("?")).not.toContain("user_1");
    expect(values).toEqual(["user_1", "2026-01-01", "2027-01-01"]);
  });

  it("compares a past month with the whole previous month", async () => {
    const data = await getDashboardData("user_1", "2026-06", today);

    expect(data.partial).toBe(false);
    expect(data.current.label).toBe("Whole month");
    expect(data.previous.label).toBe("May");
    expect(data.monthly.at(-1)?.month).toBe("2026-06");
  });

  it("rejects an invalid month key", async () => {
    await expect(getDashboardData("user_1", "2026-13", today)).rejects.toThrow(RangeError);
  });
});
