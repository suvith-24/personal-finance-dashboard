import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  formatDateOnly,
  formatDisplayDate,
  formatMonthLabel,
  lastNMonths,
  monthRange,
  parseDateOnly,
  parseMonthKey,
  startOfMonth,
  toMonthKey,
  todayUtc,
} from "@/lib/dates";

const utc = (year: number, month: number, day: number) => new Date(Date.UTC(year, month - 1, day));

describe("parseDateOnly / formatDateOnly", () => {
  it("round-trips a calendar date at UTC midnight", () => {
    const date = parseDateOnly("2026-03-09");
    expect(date?.toISOString()).toBe("2026-03-09T00:00:00.000Z");
    expect(formatDateOnly(date!)).toBe("2026-03-09");
  });

  it.each(["2026-02-30", "2026-13-01", "26-01-01", "2026-1-1", "not-a-date", ""])(
    "rejects %s",
    (value) => {
      expect(parseDateOnly(value)).toBeNull();
    },
  );

  it("accepts 29 February in a leap year only", () => {
    expect(parseDateOnly("2028-02-29")).not.toBeNull();
    expect(parseDateOnly("2027-02-29")).toBeNull();
  });
});

describe("todayUtc", () => {
  it("drops the time of day", () => {
    expect(todayUtc(new Date("2026-12-21T23:59:59.999Z")).toISOString()).toBe(
      "2026-12-21T00:00:00.000Z",
    );
  });
});

describe("addDays / addMonths", () => {
  it("adds days across month boundaries", () => {
    expect(formatDateOnly(addDays(utc(2026, 1, 30), 3))).toBe("2026-02-02");
  });

  it("clamps the day when the target month is shorter", () => {
    expect(formatDateOnly(addMonths(utc(2026, 1, 31), 1))).toBe("2026-02-28");
    expect(formatDateOnly(addMonths(utc(2028, 1, 31), 1))).toBe("2028-02-29");
  });

  it("moves across year boundaries in both directions", () => {
    expect(formatDateOnly(addMonths(utc(2026, 11, 15), 3))).toBe("2027-02-15");
    expect(formatDateOnly(addMonths(utc(2026, 2, 15), -3))).toBe("2025-11-15");
  });
});

describe("month keys", () => {
  it("converts between dates and YYYY-MM keys", () => {
    expect(toMonthKey(utc(2026, 7, 19))).toBe("2026-07");
    expect(parseMonthKey("2026-07")?.toISOString()).toBe("2026-07-01T00:00:00.000Z");
  });

  it.each(["2026-00", "2026-13", "2026-7", "2026", "abcd-ef"])("rejects %s", (value) => {
    expect(parseMonthKey(value)).toBeNull();
  });

  it("returns a half-open range for a month", () => {
    const { start, end } = monthRange("2026-12");
    expect(formatDateOnly(start)).toBe("2026-12-01");
    expect(formatDateOnly(end)).toBe("2027-01-01");
  });

  it("accepts a date when building a month range", () => {
    expect(formatDateOnly(monthRange(utc(2026, 2, 17)).start)).toBe("2026-02-01");
  });

  it("throws for an invalid month key", () => {
    expect(() => monthRange("2026-15")).toThrow(RangeError);
  });

  it("lists the last N months oldest first", () => {
    expect(lastNMonths(4, utc(2026, 2, 10))).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });

  it("finds the start of a month", () => {
    expect(formatDateOnly(startOfMonth(utc(2026, 5, 31)))).toBe("2026-05-01");
  });
});

describe("formatting", () => {
  it("formats month labels", () => {
    expect(formatMonthLabel("2026-12")).toBe("Dec 2026");
    expect(formatMonthLabel("2026-12", "long")).toBe("December 2026");
    expect(formatMonthLabel("invalid")).toBe("invalid");
  });

  it("formats display dates without time-zone drift", () => {
    expect(formatDisplayDate(utc(2026, 1, 1))).toBe("Jan 1, 2026");
  });
});
