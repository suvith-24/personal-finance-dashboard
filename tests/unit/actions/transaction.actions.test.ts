import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createTransaction: vi.fn(),
  updateTransaction: vi.fn(),
  deleteTransaction: vi.fn(),
  getBudgetSnapshot: vi.fn(),
  revalidateApp: vi.fn(),
}));
vi.mock("@/server/auth/dal", () => ({ requireUserId: async () => "user_1" }));
vi.mock("@/server/revalidate", () => ({ revalidateApp: mocks.revalidateApp }));
vi.mock("@/server/services/transaction.service", () => ({
  createTransaction: mocks.createTransaction,
  updateTransaction: mocks.updateTransaction,
  deleteTransaction: mocks.deleteTransaction,
}));
vi.mock("@/server/services/budget.service", () => ({
  getBudgetSnapshot: mocks.getBudgetSnapshot,
}));

const { createTransactionAction, updateTransactionAction } =
  await import("@/server/actions/transaction.actions");

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const expense = form({
  type: "EXPENSE",
  amount: "200",
  categoryId: "c_food",
  date: "2026-12-21",
  description: "Big shop",
  notes: "",
});

const snapshot = (spentCents: number) => ({
  categoryName: "Groceries",
  limitCents: 60_000,
  alertThreshold: 80,
  spentCents,
  month: "2026-12",
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date("2026-12-21T12:00:00Z"), toFake: ["Date"] });
});

describe("createTransactionAction", () => {
  it("reports a budget alert when the expense crosses the alert level", async () => {
    mocks.getBudgetSnapshot
      .mockResolvedValueOnce(snapshot(30_127))
      .mockResolvedValueOnce(snapshot(50_127));

    const result = await createTransactionAction(expense);

    expect(result).toEqual({
      status: "success",
      message: "Transaction added.",
      budgetAlert: {
        level: "warning",
        categoryName: "Groceries",
        spentCents: 50_127,
        limitCents: 60_000,
        month: "2026-12",
      },
    });
    expect(mocks.createTransaction).toHaveBeenCalledWith(
      "user_1",
      expect.objectContaining({ amount: 20_000, categoryId: "c_food" }),
    );
    // Spending is read before and after the save.
    expect(mocks.getBudgetSnapshot.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.createTransaction.mock.invocationCallOrder[0]!,
    );
    expect(mocks.revalidateApp).toHaveBeenCalled();
  });

  it("stays quiet when the category has no budget or stays on track", async () => {
    mocks.getBudgetSnapshot.mockResolvedValue(null);
    expect((await createTransactionAction(expense)).budgetAlert).toBeUndefined();

    mocks.getBudgetSnapshot
      .mockResolvedValueOnce(snapshot(10_000))
      .mockResolvedValueOnce(snapshot(30_000));
    expect((await createTransactionAction(expense)).budgetAlert).toBeUndefined();
  });

  it("never checks budgets for income", async () => {
    const income = form({
      type: "INCOME",
      amount: "3000",
      categoryId: "c_salary",
      date: "2026-12-21",
      description: "Salary",
      notes: "",
    });
    const result = await createTransactionAction(income);
    expect(result.status).toBe("success");
    expect(mocks.getBudgetSnapshot).not.toHaveBeenCalled();
  });

  it("still saves when the budget check fails", async () => {
    mocks.getBudgetSnapshot.mockRejectedValue(new Error("connection lost"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await createTransactionAction(expense);

    expect(result).toEqual({ status: "success", message: "Transaction added." });
    expect(mocks.createTransaction).toHaveBeenCalled();
  });
});

describe("updateTransactionAction", () => {
  it("reports going over the limit", async () => {
    mocks.getBudgetSnapshot
      .mockResolvedValueOnce(snapshot(55_000))
      .mockResolvedValueOnce(snapshot(65_000));

    const result = await updateTransactionAction("t_1", expense);

    expect(result.budgetAlert?.level).toBe("exceeded");
    expect(mocks.updateTransaction).toHaveBeenCalledWith("user_1", "t_1", expect.any(Object));
  });
});
