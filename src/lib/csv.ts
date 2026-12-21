/**
 * CSV writing following RFC 4180: a field is quoted when it contains a comma,
 * quote or line break, quotes are doubled, and every row ends with CRLF.
 *
 * Text a spreadsheet would run as a formula (starting with =, +, -, @, tab or
 * carriage return) is prefixed with an apostrophe, so a transaction named
 * `=HYPERLINK(...)` is shown as text instead of executed. Plain numbers such
 * as "-12.50" are left untouched.
 */
export type CsvValue = string | number | null | undefined;

const FORMULA_START = /^[=+\-@\t\r]/;
const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/;
const NEEDS_QUOTES = /[",\r\n]/;

/** UTF-8 byte order mark, so spreadsheet apps detect the encoding (€, ₹, accents). */
export const CSV_BOM = "\uFEFF";

export function csvField(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  let text = typeof value === "number" ? String(value) : value;
  if (typeof value === "string" && FORMULA_START.test(text) && !PLAIN_NUMBER.test(text)) {
    text = `'${text}`;
  }
  return NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(rows: readonly (readonly CsvValue[])[]): string {
  return rows.map((row) => row.map(csvField).join(",")).join("\r\n") + "\r\n";
}
