import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { createBudget } from "@/server/services/budget.service";
import {
  createCategory,
  deleteCategory,
  listCategoriesWithUsage,
  updateCategory,
} from "@/server/services/category.service";
import { addTransactions, createUser } from "./fixtures";

const pets = { name: "Pets", type: "EXPENSE", color: "green", icon: "circle-ellipsis" } as const;

describe("category service", () => {
  it("keeps names unique per user and type", async () => {
    const user = await createUser();
    const other = await createUser();

    await createCategory(user.id, pets);
    await expect(createCategory(user.id, pets)).rejects.toMatchObject({
      name: ConflictError.name,
      field: "name",
      message: "You already have an expense category named “Pets”.",
    });

    // The same name is fine as income, and for another user.
    await expect(createCategory(user.id, { ...pets, type: "INCOME" })).resolves.toMatchObject({
      name: "Pets",
      type: "INCOME",
    });
    await expect(createCategory(other.id, pets)).resolves.toMatchObject({ name: "Pets" });
  });

  it("renames a category and rejects a name already in use", async () => {
    const user = await createUser();
    const id = user.category("Dining Out");

    await expect(
      updateCategory(user.id, id, { name: "Restaurants", color: "orange", icon: "utensils" }),
    ).resolves.toMatchObject({ name: "Restaurants", type: "EXPENSE" });
    await expect(
      updateCategory(user.id, id, { name: "Groceries", color: "orange", icon: "utensils" }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("counts how many transactions use each category", async () => {
    const user = await createUser();
    await addTransactions(user, [
      { category: "Groceries", amountCents: 1_000, date: "2026-12-01" },
      { category: "Groceries", amountCents: 2_000, date: "2026-12-02" },
    ]);
    await createBudget(user.id, {
      categoryId: user.category("Groceries"),
      amount: 50_000,
      alertThreshold: 80,
    });

    const categories = await listCategoriesWithUsage(user.id);
    expect(categories.find((c) => c.name === "Groceries")).toMatchObject({
      transactionCount: 2,
      hasBudget: true,
    });
    expect(categories.find((c) => c.name === "Housing")).toMatchObject({
      transactionCount: 0,
      hasBudget: false,
    });
    // Expenses first, alphabetical within each type.
    expect(categories[0]?.name).toBe("Dining Out");
    expect(categories.at(-1)?.name).toBe("Salary");
  });

  it("refuses to delete a category in use unless its transactions move", async () => {
    const user = await createUser();
    await addTransactions(user, [
      { category: "Dining Out", amountCents: 1_500, date: "2026-12-01" },
      { category: "Dining Out", amountCents: 2_500, date: "2026-12-02" },
    ]);

    await expect(deleteCategory(user.id, user.category("Dining Out"))).rejects.toMatchObject({
      name: ConflictError.name,
      message: "This category is used by 2 transactions. Choose a category to move them to.",
    });
    await expect(
      deleteCategory(user.id, user.category("Dining Out"), user.category("Salary")),
    ).rejects.toMatchObject({ name: ValidationError.name, field: "reassignTo" });

    expect(await db.category.count({ where: { id: user.category("Dining Out") } })).toBe(1);
  });

  it("moves transactions and deletes the category in one step, removing its budget", async () => {
    const user = await createUser();
    await addTransactions(user, [
      { category: "Dining Out", amountCents: 1_500, date: "2026-12-01" },
      { category: "Dining Out", amountCents: 2_500, date: "2026-12-02" },
    ]);
    await createBudget(user.id, {
      categoryId: user.category("Dining Out"),
      amount: 20_000,
      alertThreshold: 80,
    });

    const result = await deleteCategory(
      user.id,
      user.category("Dining Out"),
      user.category("Groceries"),
    );

    expect(result).toEqual({ movedTransactions: 2 });
    expect(await db.transaction.count({ where: { categoryId: user.category("Groceries") } })).toBe(
      2,
    );
    expect(await db.budget.count({ where: { userId: user.id } })).toBe(0);
  });

  it("deletes an unused category, but not another user's", async () => {
    const user = await createUser();
    const other = await createUser();

    await expect(deleteCategory(other.id, user.category("Travel"))).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(deleteCategory(user.id, user.category("Travel"))).resolves.toEqual({
      movedTransactions: 0,
    });
  });

  it("is protected by the database from orphaning transactions", async () => {
    const user = await createUser();
    await addTransactions(user, [{ category: "Health", amountCents: 900, date: "2026-12-05" }]);

    const error = await db.category
      .delete({ where: { id: user.category("Health") } })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect((error as Prisma.PrismaClientKnownRequestError).code).toBe("P2003");
  });
});
