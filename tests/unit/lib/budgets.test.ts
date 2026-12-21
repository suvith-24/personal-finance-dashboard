import { describe, expect, it } from "vitest";
import {
  describeBudgetAlert,
  detectBudgetAlert,
  getBudgetProgress,
  getBudgetStatus,
  projectMonthEnd,
  thresholdAmountCents,
} from "@/lib/budgets";

const budget = { limitCents: 60_000, alertThreshold: 80 };

describe("getBudgetStatus", () => {
  it.each([
    [0, "on-track"],
    [47_999, "on-track"],
    [48_000, "warning"],
    [60_000, "warning"],
    [60_001, "exceeded"],
  ] as const)("spending %i cents is %s", (spentCents, status) => {
    expect(getBudgetStatus({ ...budget, spentCents })).toBe(status);
  });

  it("warns only at 100% when the threshold is 100", () => {
    expect(getBudgetStatus({ limitCents: 1000, alertThreshold: 100, spentCents: 999 })).toBe(
      "on-track",
    );
    expect(getBudgetStatus({ limitCents: 1000, alertThreshold: 100, spentCents: 1000 })).toBe(
      "warning",
    );
  });
});

describe("getBudgetProgress", () => {
  it("reports an uncapped percentage and a signed remainder", () => {
    expect(getBudgetProgress({ ...budget, spentCents: 30_000 })).toEqual({
      percent: 50,
      remainingCents: 30_000,
      status: "on-track",
    });
    expect(getBudgetProgress({ ...budget, spentCents: 75_000 })).toEqual({
      percent: 125,
      remainingCents: -15_000,
      status: "exceeded",
    });
  });
});

describe("thresholdAmountCents", () => {
  it("is the spending at which the alert fires", () => {
    expect(thresholdAmountCents(60_000, 80)).toBe(48_000);
    expect(thresholdAmountCents(3_333, 75)).toBe(2_500);
  });
});

describe("projectMonthEnd", () => {
  it("extends the daily pace to the whole month", () => {
    expect(projectMonthEnd(30_000, 10, 30)).toBe(90_000);
  });

  it("waits for enough of the month to pass and stops once it is over", () => {
    expect(projectMonthEnd(30_000, 3, 30)).toBeNull();
    expect(projectMonthEnd(30_000, 30, 30)).toBeNull();
  });
});

describe("detectBudgetAlert", () => {
  const groceries = { ...budget, categoryName: "Groceries", month: "2026-12" };

  it("alerts when spending crosses the threshold", () => {
    expect(detectBudgetAlert(groceries, 40_000, 50_000)).toEqual({
      level: "warning",
      categoryName: "Groceries",
      spentCents: 50_000,
      limitCents: 60_000,
      month: "2026-12",
    });
  });

  it("alerts when spending goes over the limit, even from below the threshold", () => {
    expect(detectBudgetAlert(groceries, 40_000, 65_000)?.level).toBe("exceeded");
    expect(detectBudgetAlert(groceries, 50_000, 65_000)?.level).toBe("exceeded");
  });

  it("does not repeat an alert that already applied", () => {
    expect(detectBudgetAlert(groceries, 50_000, 55_000)).toBeNull();
    expect(detectBudgetAlert(groceries, 65_000, 70_000)).toBeNull();
  });

  it("stays quiet when spending stays on track or goes down", () => {
    expect(detectBudgetAlert(groceries, 10_000, 20_000)).toBeNull();
    expect(detectBudgetAlert(groceries, 65_000, 50_000)).toBeNull();
  });
});

describe("describeBudgetAlert", () => {
  const base = { categoryName: "Dining Out", limitCents: 30_000, month: "2026-12" };

  it("describes a warning with the share used", () => {
    expect(
      describeBudgetAlert({ ...base, level: "warning", spentCents: 27_337 }, "USD", "2026-12"),
    ).toEqual({
      title: "Dining Out budget is 91% used",
      description: "$273.37 spent of $300.00 this month.",
    });
  });

  it("describes an overspend with the amount over and the month", () => {
    expect(
      describeBudgetAlert({ ...base, level: "exceeded", spentCents: 35_000 }, "USD", "2027-01"),
    ).toEqual({
      title: "Dining Out is over budget",
      description: "$350.00 spent of $300.00 in December 2026, $50.00 over the limit.",
    });
  });
});
