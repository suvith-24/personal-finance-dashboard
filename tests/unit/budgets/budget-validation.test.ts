import { describe, expect, it } from "vitest";
import { type z } from "zod";
import { budgetLimitSchema, createBudgetSchema } from "@/lib/validations/budget";

function errorsOf(result: { error?: z.ZodError }) {
  return Object.fromEntries(
    (result.error?.issues ?? []).map((issue) => [String(issue.path[0]), issue.message]),
  );
}

describe("createBudgetSchema", () => {
  it("parses a limit in cents and a whole-number threshold", () => {
    expect(
      createBudgetSchema.parse({ categoryId: "c_food", amount: "1,200.50", alertThreshold: "85" }),
    ).toEqual({ categoryId: "c_food", amount: 120_050, alertThreshold: 85 });
  });

  it("explains each invalid field", () => {
    const result = createBudgetSchema.safeParse({ amount: "0", alertThreshold: "" });
    expect(errorsOf(result)).toEqual({
      categoryId: "Choose a category.",
      amount: "Amount must be greater than zero.",
      alertThreshold: "Choose an alert level between 1% and 100%.",
    });
  });

  it.each(["0", "101", "80.5", "abc"])("rejects an alert level of %s", (alertThreshold) => {
    const result = budgetLimitSchema.safeParse({ amount: "100", alertThreshold });
    expect(errorsOf(result)).toEqual({
      alertThreshold: "Choose an alert level between 1% and 100%.",
    });
  });
});

describe("budgetLimitSchema", () => {
  it("ignores the category, which can't change after creation", () => {
    expect(
      budgetLimitSchema.parse({ categoryId: "c_other", amount: "50", alertThreshold: "100" }),
    ).toEqual({ amount: 5_000, alertThreshold: 100 });
  });
});
