import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";

const db = vi.hoisted(() => ({
  $transaction: vi.fn(),
  category: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  transaction: { updateMany: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ db }));

const { createCategory, deleteCategory, listCategoriesWithUsage, updateCategory } =
  await import("@/server/services/category.service");

const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: "test",
  });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("listCategoriesWithUsage", () => {
  it("adds transaction counts and budget flags", async () => {
    db.category.findMany.mockResolvedValue([
      {
        id: "c1",
        name: "Groceries",
        type: "EXPENSE",
        color: "green",
        icon: "shopping-cart",
        budget: { id: "b1" },
        _count: { transactions: 12 },
      },
    ]);

    expect(await listCategoriesWithUsage("user_1")).toEqual([
      {
        id: "c1",
        name: "Groceries",
        type: "EXPENSE",
        color: "green",
        icon: "shopping-cart",
        transactionCount: 12,
        hasBudget: true,
      },
    ]);
  });
});

describe("createCategory", () => {
  it("turns a duplicate name into a conflict on the name field", async () => {
    db.category.create.mockRejectedValue(uniqueViolation());

    await expect(
      createCategory("user_1", {
        name: "Groceries",
        type: "EXPENSE",
        color: "green",
        icon: "home",
      }),
    ).rejects.toMatchObject({
      constructor: ConflictError,
      field: "name",
      message: "You already have an expense category named “Groceries”.",
    });
  });
});

describe("updateCategory", () => {
  it("refuses to update another user's category", async () => {
    db.category.findFirst.mockResolvedValue(null);

    await expect(
      updateCategory("user_1", "c_other", { name: "X", color: "blue", icon: "home" }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(db.category.update).not.toHaveBeenCalled();
  });
});

describe("deleteCategory", () => {
  const usedCategory = { id: "c1", type: "EXPENSE", _count: { transactions: 3 } };

  it("deletes an unused category directly", async () => {
    db.category.findFirst.mockResolvedValue({ ...usedCategory, _count: { transactions: 0 } });

    await expect(deleteCategory("user_1", "c1")).resolves.toEqual({ movedTransactions: 0 });
    expect(db.category.delete).toHaveBeenCalledWith({ where: { id: "c1" } });
  });

  it("requires a destination when transactions use the category", async () => {
    db.category.findFirst.mockResolvedValue(usedCategory);

    await expect(deleteCategory("user_1", "c1")).rejects.toThrow(
      "This category is used by 3 transactions. Choose a category to move them to.",
    );
    expect(db.category.delete).not.toHaveBeenCalled();
  });

  it("rejects moving transactions into the same category", async () => {
    db.category.findFirst.mockResolvedValue(usedCategory);

    await expect(deleteCategory("user_1", "c1", "c1")).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects a destination of the other type", async () => {
    db.category.findFirst
      .mockResolvedValueOnce(usedCategory)
      .mockResolvedValueOnce({ type: "INCOME" });

    await expect(deleteCategory("user_1", "c1", "c2")).rejects.toMatchObject({
      field: "reassignTo",
      message: "Transactions can only move to a category of the same type.",
    });
  });

  it("moves the transactions and deletes the category atomically", async () => {
    db.category.findFirst
      .mockResolvedValueOnce(usedCategory)
      .mockResolvedValueOnce({ type: "EXPENSE" });
    db.transaction.updateMany.mockReturnValue("update-op");
    db.category.delete.mockReturnValue("delete-op");
    db.$transaction.mockResolvedValue([{ count: 3 }, {}]);

    await expect(deleteCategory("user_1", "c1", "c2")).resolves.toEqual({ movedTransactions: 3 });
    expect(db.transaction.updateMany).toHaveBeenCalledWith({
      where: { userId: "user_1", categoryId: "c1" },
      data: { categoryId: "c2" },
    });
    expect(db.$transaction).toHaveBeenCalledWith(["update-op", "delete-op"]);
  });
});
