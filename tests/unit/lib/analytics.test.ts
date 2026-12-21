import { describe, expect, it } from "vitest";
import {
  buildMonthlySeries,
  changeDirection,
  changeSentiment,
  computeChange,
  getCurrentPeriod,
  getPreviousPeriod,
  netCents,
  niceScale,
  getMonthNavigation,
  rankCategories,
  resolveMonthParam,
  savingsRate,
  withSign,
} from "@/lib/analytics";
import { formatDateOnly, parseDateOnly } from "@/lib/dates";

const day = (value: string) => parseDateOnly(value)!;
const range = (period: { start: Date; end: Date }) => [
  formatDateOnly(period.start),
  formatDateOnly(period.end),
];

describe("buildMonthlySeries", () => {
  it("returns one point per month in order, filling gaps with zeros", () => {
    const series = buildMonthlySeries(
      ["2026-10", "2026-11", "2026-12"],
      [
        { month: "2026-12", type: "EXPENSE", totalCents: 5000, count: 2 },
        { month: "2026-10", type: "INCOME", totalCents: 20000, count: 1 },
        { month: "2026-10", type: "EXPENSE", totalCents: 7500, count: 3 },
      ],
    );
    expect(series).toEqual([
      { month: "2026-10", incomeCents: 20000, expenseCents: 7500, transactionCount: 4 },
      { month: "2026-11", incomeCents: 0, expenseCents: 0, transactionCount: 0 },
      { month: "2026-12", incomeCents: 0, expenseCents: 5000, transactionCount: 2 },
    ]);
  });

  it("ignores rows outside the requested months", () => {
    const series = buildMonthlySeries(
      ["2026-12"],
      [{ month: "2025-01", type: "INCOME", totalCents: 100, count: 1 }],
    );
    expect(series[0]!.incomeCents).toBe(0);
  });
});

describe("netCents and savingsRate", () => {
  it("computes net and the share of income saved", () => {
    expect(netCents({ incomeCents: 500000, expenseCents: 350000 })).toBe(150000);
    expect(savingsRate({ incomeCents: 500000, expenseCents: 350000 })).toBe(30);
  });

  it("can be negative when spending exceeds income", () => {
    expect(savingsRate({ incomeCents: 100000, expenseCents: 125000 })).toBe(-25);
  });

  it("is undefined without income", () => {
    expect(savingsRate({ incomeCents: 0, expenseCents: 5000 })).toBeNull();
  });
});

describe("computeChange", () => {
  it("returns the absolute and relative change", () => {
    expect(computeChange(120, 100)).toEqual({ absolute: 20, percent: 20 });
    expect(computeChange(80, 100)).toEqual({ absolute: -20, percent: -20 });
  });

  it("uses the magnitude of a negative baseline", () => {
    // Going from -100 to -50 is an improvement of 50%.
    expect(computeChange(-50, -100)).toEqual({ absolute: 50, percent: 50 });
  });

  it("has no percentage when the previous value is zero", () => {
    expect(computeChange(100, 0)).toEqual({ absolute: 100, percent: null });
  });

  it("is unknown when a value is missing", () => {
    expect(computeChange(null, 10)).toBeNull();
    expect(computeChange(10, null)).toBeNull();
  });
});

describe("rankCategories", () => {
  const item = (categoryId: string, amountCents: number, transactionCount = 1) => ({
    categoryId,
    amountCents,
    transactionCount,
  });

  it("sorts by amount and adds shares", () => {
    const ranked = rankCategories([item("a", 100), item("b", 300)]);
    expect(ranked.map((entry) => [entry.categoryId, entry.share])).toEqual([
      ["b", 75],
      ["a", 25],
    ]);
  });

  it("folds the tail into Other", () => {
    const items = ["a", "b", "c", "d", "e"].map((id, index) => item(id, 500 - index * 100, 2));
    const ranked = rankCategories(items, 3);
    expect(ranked).toHaveLength(4);
    expect(ranked[3]).toEqual({
      kind: "other",
      categoryId: "other",
      amountCents: 300,
      transactionCount: 4,
      categoryCount: 2,
      share: 20,
    });
  });

  it("does not create an Other entry for a single leftover category", () => {
    const ranked = rankCategories([item("a", 3), item("b", 2), item("c", 1)], 2);
    expect(ranked.map((entry) => entry.kind)).toEqual(["category", "category", "category"]);
  });

  it("ignores empty categories and returns nothing without spending", () => {
    expect(rankCategories([item("a", 0)])).toEqual([]);
    expect(rankCategories([item("a", 0), item("b", 10)])).toHaveLength(1);
  });
});

describe("niceScale", () => {
  it.each([
    [7300, { max: 8000, ticks: [0, 2000, 4000, 6000, 8000] }],
    [950, { max: 1000, ticks: [0, 250, 500, 750, 1000] }],
    [12, { max: 15, ticks: [0, 5, 10, 15] }],
    [100, { max: 100, ticks: [0, 25, 50, 75, 100] }],
    [0.9, { max: 1, ticks: [0, 0.25, 0.5, 0.75, 1] }],
  ])("rounds %d up to a clean scale", (value, expected) => {
    expect(niceScale(value)).toEqual(expected);
  });

  it("returns a unit scale for empty data", () => {
    expect(niceScale(0)).toEqual({ max: 1, ticks: [0, 1] });
    expect(niceScale(Number.NaN)).toEqual({ max: 1, ticks: [0, 1] });
  });
});

describe("resolveMonthParam", () => {
  const today = day("2026-12-21");

  it("defaults to the current month", () => {
    expect(resolveMonthParam(undefined, today)).toBe("2026-12");
    expect(resolveMonthParam("not-a-month", today)).toBe("2026-12");
    expect(resolveMonthParam("2026-13", today)).toBe("2026-12");
  });

  it("accepts past months but not future ones", () => {
    expect(resolveMonthParam("2026-03", today)).toBe("2026-03");
    expect(resolveMonthParam("2027-01", today)).toBe("2026-12");
    expect(resolveMonthParam("1999-12", today)).toBe("2026-12");
  });

  it("uses the first value of a repeated parameter", () => {
    expect(resolveMonthParam(["2026-05", "2026-06"], today)).toBe("2026-05");
  });
});

describe("getMonthNavigation", () => {
  const today = day("2026-12-21");

  it("links to the neighbouring months", () => {
    expect(getMonthNavigation("2026-06", today)).toEqual({
      month: "2026-06",
      label: "June 2026",
      previousMonth: "2026-05",
      nextMonth: "2026-07",
      isCurrentMonth: false,
    });
  });

  it("stops at the current month and at the earliest month", () => {
    expect(getMonthNavigation("2026-12", today)).toMatchObject({
      previousMonth: "2026-11",
      nextMonth: null,
      isCurrentMonth: true,
    });
    expect(getMonthNavigation("2000-01", today).previousMonth).toBeNull();
  });
});

describe("getCurrentPeriod", () => {
  it("covers month-to-date while the month is in progress", () => {
    const period = getCurrentPeriod("2026-12", day("2026-12-21"));
    expect(range(period)).toEqual(["2026-12-01", "2026-12-22"]);
    expect(period).toMatchObject({ partial: true, label: "Month to date" });
  });

  it("covers the whole month for a past month", () => {
    const period = getCurrentPeriod("2026-11", day("2026-12-21"));
    expect(range(period)).toEqual(["2026-11-01", "2026-12-01"]);
    expect(period.partial).toBe(false);
  });
});

describe("getPreviousPeriod", () => {
  it("compares the same number of days while the month is in progress", () => {
    const period = getPreviousPeriod("2026-12", day("2026-12-21"));
    expect(range(period)).toEqual(["2026-11-01", "2026-11-22"]);
    expect(period.label).toBe("Nov 1–21");
  });

  it("uses the whole previous month for a completed month", () => {
    const period = getPreviousPeriod("2026-11", day("2026-12-21"));
    expect(range(period)).toEqual(["2026-10-01", "2026-11-01"]);
    expect(period.label).toBe("Oct");
  });

  it("uses the whole previous month when it is shorter than the elapsed days", () => {
    const period = getPreviousPeriod("2026-03", day("2026-03-30"));
    expect(range(period)).toEqual(["2026-02-01", "2026-03-01"]);
    expect(period.label).toBe("Feb");
  });

  it("crosses a year boundary", () => {
    const period = getPreviousPeriod("2027-01", day("2027-01-01"));
    expect(range(period)).toEqual(["2026-12-01", "2026-12-02"]);
    expect(period.label).toBe("Dec 1");
  });
});

describe("change helpers", () => {
  it("gives the direction, treating rounding noise as flat", () => {
    expect(changeDirection(12)).toBe("up");
    expect(changeDirection(-0.5)).toBe("down");
    expect(changeDirection(1e-12)).toBe("flat");
  });

  it("judges a change by whether higher is better", () => {
    expect(changeSentiment(5, true)).toBe("positive");
    expect(changeSentiment(5, false)).toBe("negative");
    expect(changeSentiment(-5, false)).toBe("positive");
    expect(changeSentiment(0, true)).toBe("neutral");
  });

  it("signs a figure", () => {
    expect(withSign("12.4%", 12.4)).toBe("+12.4%");
    expect(withSign("$80.00", -80)).toBe("-$80.00");
    expect(withSign("0.0%", 0)).toBe("0.0%");
  });
});
