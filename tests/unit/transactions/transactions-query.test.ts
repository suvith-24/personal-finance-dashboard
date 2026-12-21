import { describe, expect, it } from "vitest";
import { parseDateOnly } from "@/lib/dates";
import {
  buildTransactionsQuery,
  getPeriodPresets,
  hasActiveFilters,
  matchPeriodPreset,
  monthTransactionsExportHref,
  monthTransactionsHref,
  nextSort,
  reportExportHref,
  transactionsExportHref,
} from "@/lib/transactions-query";
import { parseTransactionFilters } from "@/lib/validations/transaction";

const defaults = parseTransactionFilters({});
const date = (value: string) => parseDateOnly(value)!;

describe("buildTransactionsQuery", () => {
  it("omits default values", () => {
    expect(buildTransactionsQuery(defaults)).toBe("");
  });

  it("serializes active filters", () => {
    const query = buildTransactionsQuery(defaults, {
      q: "rent",
      type: "EXPENSE",
      category: "cat_1",
      from: date("2026-01-01"),
      to: date("2026-01-31"),
      sort: "amount",
      order: "asc",
      pageSize: 50,
    });
    expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
      q: "rent",
      type: "EXPENSE",
      category: "cat_1",
      from: "2026-01-01",
      to: "2026-01-31",
      sort: "amount",
      order: "asc",
      pageSize: "50",
    });
  });

  it("resets to the first page when a filter changes", () => {
    const onPageThree = { ...defaults, page: 3 };
    expect(buildTransactionsQuery(onPageThree, { type: "INCOME" })).toBe("?type=INCOME");
  });

  it("keeps the other filters when only the page changes", () => {
    const filtered = { ...defaults, q: "coffee" };
    expect(buildTransactionsQuery(filtered, { page: 2 })).toBe("?q=coffee&page=2");
  });

  it("removes a filter that is overridden with undefined", () => {
    const filtered = { ...defaults, q: "coffee", type: "EXPENSE" as const };
    expect(buildTransactionsQuery(filtered, { q: undefined })).toBe("?type=EXPENSE");
  });
});

describe("nextSort", () => {
  it("toggles the direction of the active column", () => {
    expect(nextSort({ sort: "date", order: "desc" }, "date")).toEqual({
      sort: "date",
      order: "asc",
    });
    expect(nextSort({ sort: "date", order: "asc" }, "date")).toEqual({
      sort: "date",
      order: "desc",
    });
  });

  it("sorts numbers descending and text ascending on first click", () => {
    expect(nextSort({ sort: "date", order: "desc" }, "amount")).toEqual({
      sort: "amount",
      order: "desc",
    });
    expect(nextSort({ sort: "date", order: "desc" }, "description")).toEqual({
      sort: "description",
      order: "asc",
    });
  });
});

describe("hasActiveFilters", () => {
  it("ignores sorting and pagination", () => {
    expect(hasActiveFilters({ ...defaults, sort: "amount", page: 4, pageSize: 50 })).toBe(false);
    expect(hasActiveFilters({ ...defaults, q: "x" })).toBe(true);
    expect(hasActiveFilters({ ...defaults, from: date("2026-01-01") })).toBe(true);
  });
});

describe("getPeriodPresets", () => {
  it("computes ranges relative to today", () => {
    const presets = getPeriodPresets(date("2026-03-31"));
    const byKey = Object.fromEntries(presets.map((preset) => [preset.key, preset]));
    expect(byKey["this-month"]).toMatchObject({ from: "2026-03-01", to: "2026-03-31" });
    expect(byKey["last-month"]).toMatchObject({ from: "2026-02-01", to: "2026-02-28" });
    expect(byKey["last-3-months"]).toMatchObject({ from: "2026-01-01", to: "2026-03-31" });
    expect(byKey["year-to-date"]).toMatchObject({ from: "2026-01-01", to: "2026-03-31" });
    expect(byKey["last-12-months"]).toMatchObject({ from: "2025-04-01", to: "2026-03-31" });
  });

  it("handles a year boundary", () => {
    const presets = getPeriodPresets(date("2026-01-15"));
    expect(presets.find((preset) => preset.key === "last-month")).toMatchObject({
      from: "2025-12-01",
      to: "2025-12-31",
    });
  });
});

describe("matchPeriodPreset", () => {
  const presets = getPeriodPresets(date("2026-03-31"));

  it("recognizes all time, a preset and a custom range", () => {
    expect(matchPeriodPreset(presets, undefined, undefined)).toBe("all");
    expect(matchPeriodPreset(presets, "2026-02-01", "2026-02-28")).toBe("last-month");
    expect(matchPeriodPreset(presets, "2026-02-03", "2026-02-28")).toBe("custom");
    expect(matchPeriodPreset(presets, "2026-02-01", undefined)).toBe("custom");
  });
});

describe("monthTransactionsHref", () => {
  it("links to a whole month with an inclusive end date", () => {
    expect(monthTransactionsHref("2026-02")).toBe("/transactions?from=2026-02-01&to=2026-02-28");
  });

  it("narrows to a type and category", () => {
    expect(monthTransactionsHref("2026-12", { type: "EXPENSE", category: "c_food" })).toBe(
      "/transactions?type=EXPENSE&category=c_food&from=2026-12-01&to=2026-12-31",
    );
  });
});

describe("export links", () => {
  it("exports the filtered list without its page and page size", () => {
    const filters = parseTransactionFilters({
      q: "rent",
      type: "EXPENSE",
      page: "3",
      pageSize: "50",
      sort: "amount",
    });
    expect(transactionsExportHref(filters)).toBe(
      "/api/export/transactions?q=rent&type=EXPENSE&sort=amount",
    );
    expect(transactionsExportHref(parseTransactionFilters({}))).toBe("/api/export/transactions");
  });

  it("exports a month's transactions and report", () => {
    expect(monthTransactionsExportHref("2026-12")).toBe(
      "/api/export/transactions?from=2026-12-01&to=2026-12-31",
    );
    expect(reportExportHref("2026-12")).toBe("/api/export/report?month=2026-12");
  });
});
