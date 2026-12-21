import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { createUser, type TestUser } from "./fixtures";

// Only the request-bound pieces are replaced: the signed-in user and Next.js cache
// invalidation. Validation, services and the database are real.
const session = vi.hoisted(() => ({ userId: "" }));
const revalidateApp = vi.hoisted(() => vi.fn());
vi.mock("@/server/auth/dal", () => ({ requireUserId: async () => session.userId }));
vi.mock("@/server/revalidate", () => ({ revalidateApp }));

const { createTransactionAction, updateTransactionAction, deleteTransactionAction } =
  await import("@/server/actions/transaction.actions");
const { createBudgetAction } = await import("@/server/actions/budget.actions");
const { deleteCategoryAction } = await import("@/server/actions/category.actions");

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

function expenseForm(user: TestUser, amount: string, overrides: Record<string, string> = {}) {
  return form({
    type: "EXPENSE",
    amount,
    categoryId: user.category("Groceries"),
    date: "2026-12-10",
    description: "Supermarket",
    notes: "",
    ...overrides,
  });
}

let user: TestUser;

beforeEach(async () => {
  vi.clearAllMocks();
  user = await createUser();
  session.userId = user.id;
});

describe("transaction actions", () => {
  it("saves a valid form and refreshes the app", async () => {
    const result = await createTransactionAction(expenseForm(user, "1,234.56"));

    expect(result).toEqual({ status: "success", message: "Transaction added." });
    expect(revalidateApp).toHaveBeenCalledOnce();
    expect(await db.transaction.findFirstOrThrow({ where: { userId: user.id } })).toMatchObject({
      amountCents: 123_456,
      type: "EXPENSE",
      description: "Supermarket",
      notes: null,
    });
  });

  it("returns field errors for an invalid form and saves nothing", async () => {
    const result = await createTransactionAction(
      expenseForm(user, "-5", { description: "", date: "not-a-date" }),
    );

    expect(result.status).toBe("error");
    expect(Object.keys(result.fieldErrors ?? {}).sort()).toEqual(["amount", "date", "description"]);
    expect(result.values).toMatchObject({ amount: "-5" });
    expect(revalidateApp).not.toHaveBeenCalled();
    expect(await db.transaction.count()).toBe(0);
  });

  it("warns when an expense crosses its budget's alert level, then its limit", async () => {
    await createBudgetAction(
      form({ categoryId: user.category("Groceries"), amount: "500", alertThreshold: "80" }),
    );

    const first = await createTransactionAction(expenseForm(user, "350"));
    expect(first.budgetAlert).toBeUndefined();

    const second = await createTransactionAction(expenseForm(user, "60"));
    expect(second.budgetAlert).toEqual({
      level: "warning",
      categoryName: "Groceries",
      spentCents: 41_000,
      limitCents: 50_000,
      month: "2026-12",
    });

    const third = await createTransactionAction(expenseForm(user, "100"));
    expect(third.budgetAlert).toMatchObject({ level: "exceeded", spentCents: 51_000 });

    // Each month is measured on its own.
    const november = await createTransactionAction(
      expenseForm(user, "450", { date: "2026-11-05" }),
    );
    expect(november.budgetAlert).toMatchObject({ level: "warning", month: "2026-11" });
  });

  it("updates and deletes a transaction, rejecting one that is gone", async () => {
    await createTransactionAction(expenseForm(user, "10"));
    const { id } = await db.transaction.findFirstOrThrow({ where: { userId: user.id } });

    const updated = await updateTransactionAction(
      id,
      expenseForm(user, "15", { description: "Corner shop" }),
    );
    expect(updated.status).toBe("success");
    expect(await db.transaction.findUniqueOrThrow({ where: { id } })).toMatchObject({
      amountCents: 1_500,
      description: "Corner shop",
    });

    expect(await deleteTransactionAction(id)).toEqual({
      status: "success",
      message: "Transaction deleted.",
    });
    expect(await deleteTransactionAction(id)).toEqual({
      status: "error",
      message: "That transaction no longer exists.",
    });
  });
});

describe("budget and category actions", () => {
  it("reports a duplicate budget next to the category field", async () => {
    const fields = { categoryId: user.category("Groceries"), amount: "500", alertThreshold: "80" };

    expect(await createBudgetAction(form(fields))).toEqual({
      status: "success",
      message: "Budget for Groceries created.",
    });
    expect(await createBudgetAction(form(fields))).toMatchObject({
      status: "error",
      fieldErrors: { categoryId: ["Groceries already has a budget."] },
    });
  });

  it("deletes a category after moving its transactions", async () => {
    await createTransactionAction(expenseForm(user, "10"));
    await createTransactionAction(expenseForm(user, "20"));

    const result = await deleteCategoryAction(
      user.category("Groceries"),
      user.category("Other Expenses"),
    );

    expect(result).toEqual({
      status: "success",
      message: "Category deleted. 2 transactions were moved.",
    });
    expect(
      await db.transaction.count({ where: { categoryId: user.category("Other Expenses") } }),
    ).toBe(2);
  });
});
