import { describe, expect, it } from "vitest";
import {
  MAX_AMOUNT_CENTS,
  centsToDecimalString,
  currencySymbol,
  formatCurrency,
  parseAmountToCents,
  percentageOf,
} from "@/lib/money";

describe("parseAmountToCents", () => {
  it.each([
    ["42", 4200],
    ["42.5", 4250],
    ["42.05", 4205],
    ["0.99", 99],
    ["1,234.56", 123456],
    ["$10", 1000],
    ["  7.10 ", 710],
    ["1 000", 100000],
    ["0", 0],
  ])("parses %j as %i cents", (input, expected) => {
    expect(parseAmountToCents(input)).toBe(expected);
  });

  it("avoids floating-point rounding errors", () => {
    // 0.1 + 0.2 style errors would turn 19.99 into 1998.9999…
    expect(parseAmountToCents("19.99")).toBe(1999);
    expect(parseAmountToCents("1.15")).toBe(115);
  });

  it.each(["", "abc", "1.234", "-5", "1e3", "12.", ".5", "10,00.5.1", "€5"])(
    "rejects %j",
    (input) => {
      expect(parseAmountToCents(input)).toBeNull();
    },
  );
});

describe("centsToDecimalString", () => {
  it.each([
    [0, "0.00"],
    [5, "0.05"],
    [99, "0.99"],
    [123456, "1234.56"],
    [-250, "-2.50"],
  ])("formats %i as %j", (cents, expected) => {
    expect(centsToDecimalString(cents)).toBe(expected);
  });

  it("round-trips with parseAmountToCents", () => {
    for (const cents of [1, 10, 101, 99999, MAX_AMOUNT_CENTS]) {
      expect(parseAmountToCents(centsToDecimalString(cents))).toBe(cents);
    }
  });
});

describe("formatCurrency", () => {
  it("formats cents in the given currency", () => {
    expect(formatCurrency(123456)).toBe("$1,234.56");
    expect(formatCurrency(123456, "EUR")).toBe("€1,234.56");
    expect(formatCurrency(-4500)).toBe("-$45.00");
  });

  it("can always show the sign", () => {
    expect(formatCurrency(2500, "USD", { signDisplay: "always" })).toBe("+$25.00");
    expect(formatCurrency(-2500, "USD", { signDisplay: "always" })).toBe("-$25.00");
  });

  it("supports compact notation for chart axes", () => {
    expect(formatCurrency(1_250_000, "USD", { compact: true })).toBe("$12.5K");
  });
});

describe("currencySymbol", () => {
  it("returns the symbol used in formatted amounts", () => {
    expect(currencySymbol("USD")).toBe("$");
    expect(currencySymbol("EUR")).toBe("€");
    expect(currencySymbol("INR")).toBe("₹");
  });
});

describe("percentageOf", () => {
  it("returns a percentage, or null for a zero total", () => {
    expect(percentageOf(25, 200)).toBe(12.5);
    expect(percentageOf(5, 0)).toBeNull();
  });
});

describe("formatCurrency with whole units", () => {
  it("drops the minor units", () => {
    expect(formatCurrency(123456, "USD", { wholeUnits: true })).toBe("$1,235");
    expect(formatCurrency(800000, "USD", { wholeUnits: true })).toBe("$8,000");
  });
});
