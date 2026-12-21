import { describe, expect, it } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import {
  createBudget,
  deleteBudget,
  getBudgetSnapshot,
  listBudgetAlerts,
  listBudgetsWithSpending,
  updateBudget,
} from "@/server/services/budget.service";
import { addTransactions, createUser, day, type TestUser } from "./fixtures";

function budget(user: TestUser, category: string, amount: number, alertThreshold = 80) {
  return createBudget(user.id, { categoryId: user.category(category), amount, alertThreshold });
}

describe("budget service", () => {
  it("creates one budget per expense category", async () => {
    const user = await createUser();

    await expect(budget(user, "Groceries", 60_000)).resolves.toEqual({
      categoryName: "Groceries",
    });
    await expect(budget(user, "Groceries", 10_000)).rejects.toMatchObject({
      name: ConflictError.name,
      field: "categoryId",
      message: "Groceries already has a budget.",
    });
    await expect(budget(user, "Salary", 10_000)).rejects.toMatchObject({
      name: ValidationError.name,
      message: "Budgets can only be set for expense categories.",
    });
  });

  it("measures each budget against its category's expenses in the month", async () => {
    const user = await createUser();
    const other = await createUser();
    await budget(user, "Groceries", 60_000);
    await budget(user, "Dining Out", 20_000, 90);
    await budget(user, "Travel", 100_000);
    await addTransactions(user, [
      { category: "Groceries", amountCents: 30_000, date: "2026-12-01" },
      { category: "Groceries", amountCents: 12_000, date: "2026-12-31" },
      // Outside the month, or another category: not counted.
      { category: "Groceries", amountCents: 99_000, date: "2026-11-30" },
      { category: "Groceries", amountCents: 99_000, date: "2027-01-01" },
      { category: "Housing", amountCents: 165_000, date: "2026-12-01" },
      { category: "Dining Out", amountCents: 21_000, date: "2026-12-15" },
    ]);
    await addTransactions(other, [
      { category: "Groceries", amountCents: 50_000, date: "2026-12-10" },
    ]);

    const budgets = await listBudgetsWithSpending(user.id, "2026-12");

    // Sorted by how much of the limit is used.
    expect(
      budgets.map(({ category, spentCents, limitCents, transactionCount }) => ({
        name: category.name,
        spentCents,
        limitCents,
        transactionCount,
      })),
    ).toEqual([
      { name: "Dining Out", spentCents: 21_000, limitCents: 20_000, transactionCount: 1 },
      { name: "Groceries", spentCents: 42_000, limitCents: 60_000, transactionCount: 2 },
      { name: "Travel", spentCents: 0, limitCents: 100_000, transactionCount: 0 },
    ]);
  });

  it("raises alerts for budgets near or over their limit this month", async () => {
    const user = await createUser();
    await budget(user, "Groceries", 60_000, 80);
    await budget(user, "Dining Out", 20_000, 90);
    await budget(user, "Travel", 100_000);
    await addTransactions(user, [
      { category: "Groceries", amountCents: 48_000, date: "2026-12-03" },
      { category: "Dining Out", amountCents: 20_001, date: "2026-12-04" },
      { category: "Travel", amountCents: 10_000, date: "2026-12-05" },
    ]);

    const alerts = await listBudgetAlerts(user.id, day("2026-12-21"));

    expect(alerts).toEqual([
      expect.objectContaining({ level: "exceeded", categoryName: "Dining Out", month: "2026-12" }),
      expect.objectContaining({ level: "warning", categoryName: "Groceries", spentCents: 48_000 }),
    ]);
  });

  it("updates and deletes only the owner's budgets", async () => {
    const user = await createUser();
    const other = await createUser();
    await budget(user, "Groceries", 60_000);
    const [created] = await listBudgetsWithSpending(user.id, "2026-12");
    const id = created!.id;

    await expect(
      updateBudget(other.id, id, { amount: 1, alertThreshold: 50 }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(deleteBudget(other.id, id)).rejects.toBeInstanceOf(NotFoundError);

    await updateBudget(user.id, id, { amount: 70_000, alertThreshold: 90 });
    expect(await listBudgetsWithSpending(user.id, "2026-12")).toEqual([
      expect.objectContaining({ limitCents: 70_000, alertThreshold: 90 }),
    ]);

    await deleteBudget(user.id, id);
    expect(await listBudgetsWithSpending(user.id, "2026-12")).toEqual([]);
  });

  it("takes a snapshot of a category's budget for the month of a date", async () => {
    const user = await createUser();
    await budget(user, "Groceries", 60_000);
    await addTransactions(user, [
      { category: "Groceries", amountCents: 20_000, date: "2026-11-15" },
      { category: "Groceries", amountCents: 5_000, date: "2026-12-02" },
    ]);

    await expect(
      getBudgetSnapshot(user.id, user.category("Groceries"), day("2026-11-30")),
    ).resolves.toEqual({
      categoryName: "Groceries",
      limitCents: 60_000,
      alertThreshold: 80,
      spentCents: 20_000,
      month: "2026-11",
    });
    await expect(
      getBudgetSnapshot(user.id, user.category("Housing"), day("2026-11-30")),
    ).resolves.toBeNull();
  });
});
