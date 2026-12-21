/**
 * Calendar-date helpers.
 *
 * Transactions store a calendar date (PostgreSQL `date`), which Prisma maps to a
 * JavaScript `Date` at UTC midnight. All helpers here therefore work in UTC so a
 * date never shifts by a day because of the server's or browser's time zone.
 */

/** A month identifier in `YYYY-MM` format. */
export type MonthKey = string;

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_KEY_PATTERN = /^(\d{4})-(\d{2})$/;

const pad = (value: number) => String(value).padStart(2, "0");

/** Today's calendar date (UTC). */
export function todayUtc(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/** Parses `YYYY-MM-DD` into a UTC date, or returns `null` if it is not a real date. */
export function parseDateOnly(value: string): Date | null {
  const match = DATE_ONLY_PATTERN.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  // Reject overflow such as 2026-02-31, which Date would roll into March.
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/** Formats a date as `YYYY-MM-DD` (UTC). */
export function formatDateOnly(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date.getTime());
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

/** Adds calendar months, clamping the day (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const targetMonth = date.getUTCMonth() + months;
  const firstOfTarget = new Date(Date.UTC(year, targetMonth, 1));
  const day = Math.min(
    date.getUTCDate(),
    daysInMonth(firstOfTarget.getUTCFullYear(), firstOfTarget.getUTCMonth()),
  );
  return new Date(Date.UTC(firstOfTarget.getUTCFullYear(), firstOfTarget.getUTCMonth(), day));
}

export function startOfMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

export function toMonthKey(date: Date): MonthKey {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;
}

/** Parses `YYYY-MM` into the first day of that month, or `null` when invalid. */
export function parseMonthKey(value: string): Date | null {
  const match = MONTH_KEY_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return new Date(Date.UTC(year, month - 1, 1));
}

/** Half-open range `[start, end)` covering a whole month, for database queries. */
export function monthRange(month: MonthKey | Date): { start: Date; end: Date } {
  const start = typeof month === "string" ? parseMonthKey(month) : startOfMonth(month);
  if (!start) throw new RangeError(`Invalid month key: ${String(month)}`);
  return { start, end: addMonths(start, 1) };
}

/** The `count` month keys ending with the month of `reference`, oldest first. */
export function lastNMonths(count: number, reference: Date): MonthKey[] {
  const anchor = startOfMonth(reference);
  return Array.from({ length: count }, (_, index) =>
    toMonthKey(addMonths(anchor, index - (count - 1))),
  );
}

/** Human-readable month label, e.g. "Dec 2026" (short) or "December 2026" (long). */
export function formatMonthLabel(
  month: MonthKey,
  style: "short" | "long" = "short",
  locale = "en-US",
): string {
  const date = parseMonthKey(month);
  if (!date) return month;
  return new Intl.DateTimeFormat(locale, {
    month: style,
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Human-readable calendar date, e.g. "Dec 21, 2026". */
export function formatDisplayDate(date: Date, locale = "en-US"): string {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
