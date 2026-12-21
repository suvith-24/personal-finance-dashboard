import { describe, expect, it } from "vitest";
import { DEFAULT_CATEGORIES } from "@/config/categories";
import { isCategoryColor } from "@/config/category-palette";
import { addMonths, startOfMonth, toMonthKey } from "@/lib/dates";
import { DEMO_BUDGETS, createRandom, generateDemoTransactions } from "../../../prisma/demo-data";

const today = new Date(Date.UTC(2026, 11, 21));
const generate = () => generateDemoTransactions({ today, months: 12, random: createRandom(42) });

describe("createRandom", () => {
  it("is deterministic for a given seed", () => {
    const a = createRandom(7);
    const b = createRandom(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("produces values in [0, 1)", () => {
    const random = createRandom(123);
    for (let i = 0; i < 1000; i += 1) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe("generateDemoTransactions", () => {
  it("is reproducible", () => {
    expect(generate()).toEqual(generate());
  });

  it("only produces positive whole-cent amounts", () => {
    for (const transaction of generate()) {
      expect(Number.isInteger(transaction.amountCents)).toBe(true);
      expect(transaction.amountCents).toBeGreaterThan(0);
    }
  });

  it("stays within the requested window and never goes into the future", () => {
    const earliest = addMonths(startOfMonth(today), -11);
    for (const { date } of generate()) {
      expect(date.getTime()).toBeGreaterThanOrEqual(earliest.getTime());
      expect(date.getTime()).toBeLessThanOrEqual(today.getTime());
    }
  });

  it("references only default categories with a matching type", () => {
    const known = new Set(DEFAULT_CATEGORIES.map((c) => `${c.type}:${c.name}`));
    for (const transaction of generate()) {
      expect(known).toContain(`${transaction.type}:${transaction.categoryName}`);
    }
  });

  it("includes a salary payment in every month", () => {
    const salaryMonths = new Set(
      generate()
        .filter((t) => t.categoryName === "Salary")
        .map((t) => toMonthKey(t.date)),
    );
    expect(salaryMonths.size).toBe(12);
  });

  it("returns transactions sorted by date", () => {
    const dates = generate().map((t) => t.date.getTime());
    expect(dates).toEqual([...dates].sort((a, b) => a - b));
  });
});

describe("seed reference data", () => {
  it("only budgets expense categories that exist", () => {
    const expenseNames = new Set(
      DEFAULT_CATEGORIES.filter((c) => c.type === "EXPENSE").map((c) => c.name),
    );
    for (const budget of DEMO_BUDGETS) {
      expect(expenseNames).toContain(budget.categoryName);
      expect(budget.alertThreshold).toBeGreaterThanOrEqual(1);
      expect(budget.alertThreshold).toBeLessThanOrEqual(100);
    }
  });

  it("gives every default category a palette color and a unique name per type", () => {
    const keys = DEFAULT_CATEGORIES.map((c) => `${c.type}:${c.name}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(DEFAULT_CATEGORIES.every((c) => isCategoryColor(c.color))).toBe(true);
  });
});
