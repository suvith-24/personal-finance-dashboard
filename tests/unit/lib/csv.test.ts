import { describe, expect, it } from "vitest";
import { csvField, toCsv } from "@/lib/csv";

describe("csvField", () => {
  it("leaves simple values as they are", () => {
    expect(csvField("Groceries")).toBe("Groceries");
    expect(csvField(42)).toBe("42");
    expect(csvField("-12.50")).toBe("-12.50");
    expect(csvField(null)).toBe("");
    expect(csvField(undefined)).toBe("");
  });

  it("quotes commas, quotes and line breaks", () => {
    expect(csvField("Rent, December")).toBe('"Rent, December"');
    expect(csvField('The "big" shop')).toBe('"The ""big"" shop"');
    expect(csvField("line one\nline two")).toBe('"line one\nline two"');
  });

  it.each(["=SUM(A1:A2)", "+1+1", "-2+3", "@cmd", "\tTab"])(
    "neutralizes the formula-like text %j",
    (value) => {
      expect(csvField(value).replace(/^"/, "")).toMatch(/^'/);
    },
  );

  it("quotes a neutralized formula that contains a comma", () => {
    expect(csvField('=HYPERLINK("http://x.test","click")')).toBe(
      `"'=HYPERLINK(""http://x.test"",""click"")"`,
    );
  });
});

describe("toCsv", () => {
  it("joins rows with CRLF and ends with a line break", () => {
    expect(
      toCsv([
        ["Date", "Amount"],
        ["2026-12-01", "-12.50"],
      ]),
    ).toBe("Date,Amount\r\n2026-12-01,-12.50\r\n");
  });
});
