import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { formatDateOnly } from "@/lib/dates";
import {
  DEFAULT_PAGE_SIZE,
  parseTransactionFilters,
  transactionInputSchema,
} from "@/lib/validations/transaction";

const valid = {
  type: "EXPENSE",
  amount: "1,234.50",
  categoryId: "cat_123",
  date: "2026-12-01",
  description: "  Weekly groceries  ",
  notes: "",
};

function fieldErrors(input: unknown) {
  const result = transactionInputSchema.safeParse(input);
  if (result.success) return {};
  return z.flattenError(result.error).fieldErrors as Record<string, string[] | undefined>;
}

describe("transactionInputSchema", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-21T12:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("parses and normalizes a valid transaction", () => {
    const result = transactionInputSchema.parse(valid);
    expect(result).toEqual({
      type: "EXPENSE",
      amount: 123450,
      categoryId: "cat_123",
      date: new Date(Date.UTC(2026, 11, 1)),
      description: "Weekly groceries",
      notes: undefined,
    });
  });

  it("keeps non-empty notes", () => {
    expect(transactionInputSchema.parse({ ...valid, notes: " Split with Sam " }).notes).toBe(
      "Split with Sam",
    );
  });

  it.each([
    ["", "Enter an amount."],
    ["abc", "Enter a valid amount, e.g. 42.50."],
    ["0", "Amount must be greater than zero."],
    ["0.00", "Amount must be greater than zero."],
    ["10000000.01", "Amount is too large."],
  ])("rejects the amount %j", (amount, message) => {
    expect(fieldErrors({ ...valid, amount }).amount).toEqual([message]);
  });

  it("rejects impossible and out-of-range dates", () => {
    expect(fieldErrors({ ...valid, date: "2026-02-30" }).date).toEqual(["Choose a valid date."]);
    expect(fieldErrors({ ...valid, date: "1999-12-31" }).date).toEqual([
      "Choose a date between 2000 and next year.",
    ]);
    expect(fieldErrors({ ...valid, date: "2028-01-01" }).date).toEqual([
      "Choose a date between 2000 and next year.",
    ]);
  });

  it("accepts a planned transaction later this year", () => {
    expect(fieldErrors({ ...valid, date: "2027-06-30" }).date).toBeUndefined();
  });

  it("requires a category, type and description with friendly messages", () => {
    const errors = fieldErrors({ amount: "5", date: "2026-12-01" });
    expect(errors.categoryId).toEqual(["Choose a category."]);
    expect(errors.type).toEqual(["Choose income or expense."]);
    expect(errors.description).toEqual(["Add a short description."]);
  });

  it("limits description and notes length", () => {
    const errors = fieldErrors({ ...valid, description: "x".repeat(121), notes: "y".repeat(501) });
    expect(errors.description).toEqual(["Keep the description under 120 characters."]);
    expect(errors.notes).toEqual(["Keep notes under 500 characters."]);
  });
});

describe("parseTransactionFilters", () => {
  it("returns defaults for an empty query", () => {
    expect(parseTransactionFilters({})).toEqual({
      q: undefined,
      type: undefined,
      category: undefined,
      from: undefined,
      to: undefined,
      sort: "date",
      order: "desc",
      page: 1,
      pageSize: DEFAULT_PAGE_SIZE,
    });
  });

  it("parses valid values", () => {
    const filters = parseTransactionFilters({
      q: " coffee ",
      type: "INCOME",
      category: "cat_1",
      from: "2026-01-01",
      to: "2026-01-31",
      sort: "amount",
      order: "asc",
      page: "3",
      pageSize: "50",
    });
    expect(filters).toMatchObject({
      q: "coffee",
      type: "INCOME",
      category: "cat_1",
      sort: "amount",
      order: "asc",
      page: 3,
      pageSize: 50,
    });
    expect(formatDateOnly(filters.from!)).toBe("2026-01-01");
    expect(formatDateOnly(filters.to!)).toBe("2026-01-31");
  });

  it("falls back to defaults for malformed values instead of failing", () => {
    const filters = parseTransactionFilters({
      type: "TRANSFER",
      from: "yesterday",
      sort: "password",
      order: "sideways",
      page: "-4",
      pageSize: "1000",
    });
    expect(filters).toMatchObject({
      type: undefined,
      from: undefined,
      sort: "date",
      order: "desc",
      page: 1,
      pageSize: DEFAULT_PAGE_SIZE,
    });
  });

  it("uses the first value of a repeated parameter", () => {
    expect(parseTransactionFilters({ type: ["EXPENSE", "INCOME"] }).type).toBe("EXPENSE");
  });

  it("swaps a reversed date range", () => {
    const filters = parseTransactionFilters({ from: "2026-03-31", to: "2026-03-01" });
    expect(formatDateOnly(filters.from!)).toBe("2026-03-01");
    expect(formatDateOnly(filters.to!)).toBe("2026-03-31");
  });

  it("treats a blank search as no search", () => {
    expect(parseTransactionFilters({ q: "   " }).q).toBeUndefined();
  });
});
