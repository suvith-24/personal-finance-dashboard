import { describe, expect, it } from "vitest";
import { createBudget } from "@/server/services/budget.service";
import { getDashboardData } from "@/server/services/dashboard.service";
import { getMonthlyReport } from "@/server/services/report.service";
import { addTransactions, createUser, day, type TestUser } from "./fixtures";

const today = day("2026-12-21");

async function seededUser(): Promise<TestUser> {
  const user = await createUser();
  await addTransactions(user, [
    // October
    { category: "Salary", type: "INCOME", amountCents: 400_000, date: "2026-10-01" },
    { category: "Housing", amountCents: 150_000, date: "2026-10-01" },
    // November: the 22nd onwards falls outside the month-to-date comparison.
    { category: "Salary", type: "INCOME", amountCents: 400_000, date: "2026-11-01" },
    { category: "Housing", amountCents: 150_000, date: "2026-11-01" },
    { category: "Groceries", amountCents: 20_000, date: "2026-11-21" },
    { category: "Groceries", amountCents: 30_000, date: "2026-11-22" },
    { category: "Travel", amountCents: 80_000, date: "2026-11-30" },
    // December, up to and after "today".
    { category: "Salary", type: "INCOME", amountCents: 420_000, date: "2026-12-01" },
    { category: "Freelance", type: "INCOME", amountCents: 60_000, date: "2026-12-12" },
    { category: "Housing", amountCents: 150_000, date: "2026-12-01", description: "Rent" },
    { category: "Groceries", amountCents: 25_000, date: "2026-12-05", description: "Market" },
    { category: "Groceries", amountCents: 15_000, date: "2026-12-19", description: "Bakery" },
    { category: "Dining Out", amountCents: 9_000, date: "2026-12-20", description: "Dinner" },
    { category: "Utilities", amountCents: 7_000, date: "2026-12-14", description: "Power" },
    { category: "Health", amountCents: 4_000, date: "2026-12-08", description: "Pharmacy" },
    { category: "Shopping", amountCents: 3_000, date: "2026-12-09", description: "Socks" },
    { category: "Subscriptions", amountCents: 2_000, date: "2026-12-02", description: "Music" },
    { category: "Education", amountCents: 1_000, date: "2026-12-03", description: "E-book" },
    { category: "Entertainment", amountCents: 6_000, date: "2026-12-31", description: "Party" },
  ]);
  await createBudget(user.id, {
    categoryId: user.category("Groceries"),
    amount: 50_000,
    alertThreshold: 80,
  });
  return user;
}

describe("dashboard data", () => {
  it("aggregates monthly totals in the database, by calendar month", async () => {
    const user = await seededUser();

    const data = await getDashboardData(user.id, "2026-12", today);

    expect(data.monthly).toHaveLength(12);
    expect(data.monthly.at(0)?.month).toBe("2026-01");
    expect(data.monthly.slice(-3)).toEqual([
      { month: "2026-10", incomeCents: 400_000, expenseCents: 150_000, transactionCount: 2 },
      { month: "2026-11", incomeCents: 400_000, expenseCents: 280_000, transactionCount: 5 },
      { month: "2026-12", incomeCents: 480_000, expenseCents: 222_000, transactionCount: 12 },
    ]);
  });

  it("compares the month so far with the same days of last month", async () => {
    const user = await seededUser();

    const data = await getDashboardData(user.id, "2026-12", today);

    expect(data.partial).toBe(true);
    // Dec 1–21 leaves out the entry on Dec 31.
    expect(data.current).toMatchObject({
      label: "Month to date",
      incomeCents: 480_000,
      expenseCents: 216_000,
      transactionCount: 11,
    });
    // Nov 1–21 leaves out Nov 22 and Nov 30.
    expect(data.previous).toMatchObject({
      label: "Nov 1–21",
      incomeCents: 400_000,
      expenseCents: 170_000,
      transactionCount: 3,
    });
  });

  it("ranks spending by category and folds the smallest into Other", async () => {
    const user = await seededUser();

    const { spending, recent, budgets } = await getDashboardData(user.id, "2026-12", today);

    expect(spending.map((entry) => (entry.kind === "other" ? "Other" : entry.name))).toEqual([
      "Housing",
      "Groceries",
      "Dining Out",
      "Utilities",
      "Entertainment",
      "Health",
      "Other",
    ]);
    expect(spending.at(-1)).toMatchObject({
      kind: "other",
      amountCents: 6_000,
      categoryCount: 3,
      transactionCount: 3,
    });
    expect(spending.reduce((sum, entry) => sum + entry.share, 0)).toBeCloseTo(100);

    expect(recent.map((item) => item.date)).toEqual([
      "2026-12-31",
      "2026-12-20",
      "2026-12-19",
      "2026-12-14",
      "2026-12-12",
      "2026-12-09",
    ]);
    expect(budgets).toEqual([expect.objectContaining({ spentCents: 40_000, limitCents: 50_000 })]);
  });

  it("keeps each user's figures separate", async () => {
    const user = await seededUser();
    const newcomer = await createUser();

    const data = await getDashboardData(newcomer.id, "2026-12", today);

    expect(data.monthly.every((month) => month.transactionCount === 0)).toBe(true);
    expect(data.spending).toEqual([]);
    expect(data.recent).toEqual([]);
    expect((await getDashboardData(user.id, "2026-12", today)).recent).toHaveLength(6);
  });
});

describe("monthly report", () => {
  it("lists every category of a finished month with shares and budgets", async () => {
    const user = await seededUser();

    const report = await getMonthlyReport(user.id, "2026-11", today);

    expect(report).toMatchObject({
      month: "2026-11",
      partial: false,
      days: 30,
      previousDays: 31,
      current: { incomeCents: 400_000, expenseCents: 280_000, transactionCount: 5 },
      previous: { label: "Oct", incomeCents: 400_000, expenseCents: 150_000 },
    });
    expect(
      report.expenses.map(({ category, amountCents, transactionCount, share, budget }) => ({
        name: category.name,
        amountCents,
        transactionCount,
        share: Math.round(share * 10) / 10,
        budget,
      })),
    ).toEqual([
      { name: "Housing", amountCents: 150_000, transactionCount: 1, share: 53.6, budget: null },
      { name: "Travel", amountCents: 80_000, transactionCount: 1, share: 28.6, budget: null },
      {
        name: "Groceries",
        amountCents: 50_000,
        transactionCount: 2,
        share: 17.9,
        budget: { limitCents: 50_000, alertThreshold: 80 },
      },
    ]);
    expect(report.income).toEqual([
      expect.objectContaining({
        category: expect.objectContaining({ name: "Salary" }),
        share: 100,
      }),
    ]);
    expect(report.largestExpenses.map((item) => item.amountCents)).toEqual([
      150_000, 80_000, 30_000, 20_000,
    ]);
  });

  it("covers only the days so far in the current month", async () => {
    const user = await seededUser();

    const report = await getMonthlyReport(user.id, "2026-12", today);

    expect(report.partial).toBe(true);
    expect(report.days).toBe(21);
    expect(report.current.expenseCents).toBe(216_000);
    expect(report.expenses.map((row) => row.category.name)).not.toContain("Entertainment");
    expect(report.income.map((row) => row.category.name)).toEqual(["Salary", "Freelance"]);
  });
});
