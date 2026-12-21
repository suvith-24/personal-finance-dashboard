import { describe, expect, it } from "vitest";
import { DEFAULT_CATEGORIES } from "@/config/categories";
import { db } from "@/lib/db";
import { ConflictError } from "@/lib/errors";
import { createBudget } from "@/server/services/budget.service";
import { authenticateUser, registerUser, updateProfile } from "@/server/services/user.service";
import { addTransactions, createUser } from "./fixtures";

const account = { name: "Jordan Lee", email: "Jordan.Lee@Example.com", password: "Sup3r-secret!" };

describe("accounts", () => {
  it("registers an account with the default categories and a hashed password", async () => {
    const user = await registerUser(account);

    expect(user).toEqual({
      id: expect.any(String),
      name: "Jordan Lee",
      email: "jordan.lee@example.com",
    });
    const stored = await db.user.findUniqueOrThrow({
      where: { id: user.id },
      include: { _count: { select: { categories: true } } },
    });
    expect(stored._count.categories).toBe(DEFAULT_CATEGORIES.length);
    expect(stored.currency).toBe("USD");
    expect(stored.passwordHash).not.toContain(account.password);
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it("rejects a second account with the same email in any letter case", async () => {
    await registerUser(account);

    await expect(
      registerUser({ ...account, email: "JORDAN.LEE@example.com" }),
    ).rejects.toMatchObject({
      name: ConflictError.name,
      message: "An account with this email already exists.",
    });
    expect(await db.user.count()).toBe(1);
  });

  it("signs in only with the right password", async () => {
    const { id } = await registerUser(account);

    await expect(authenticateUser("jordan.lee@EXAMPLE.com", account.password)).resolves.toEqual({
      id,
    });
    await expect(authenticateUser(account.email, "wrong-password")).resolves.toBeNull();
    await expect(authenticateUser("nobody@example.com", account.password)).resolves.toBeNull();
  });

  it("updates the profile", async () => {
    const user = await createUser();

    await expect(updateProfile(user.id, { name: "Sam", currency: "EUR" })).resolves.toEqual({
      id: user.id,
      name: "Sam",
      currency: "EUR",
    });
  });

  it("deletes everything a user owns together with the account", async () => {
    const user = await createUser();
    const other = await createUser();
    await addTransactions(user, [
      { category: "Groceries", amountCents: 1_000, date: "2026-12-01" },
    ]);
    await addTransactions(other, [
      { category: "Groceries", amountCents: 2_000, date: "2026-12-01" },
    ]);
    await createBudget(user.id, {
      categoryId: user.category("Groceries"),
      amount: 10_000,
      alertThreshold: 80,
    });

    await db.user.delete({ where: { id: user.id } });

    const owned = { where: { userId: user.id } };
    expect(await db.category.count(owned)).toBe(0);
    expect(await db.transaction.count(owned)).toBe(0);
    expect(await db.budget.count(owned)).toBe(0);
    expect(await db.transaction.count({ where: { userId: other.id } })).toBe(1);
  });
});
