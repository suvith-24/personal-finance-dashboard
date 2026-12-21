import {
  addDays,
  addMonths,
  daysInMonth,
  formatMonthLabel,
  parseMonthKey,
  toMonthKey,
  type MonthKey,
} from "@/lib/dates";

/** Income and expense totals for one period, in cents. */
export type PeriodTotals = {
  incomeCents: number;
  expenseCents: number;
  transactionCount: number;
};

export type MonthlyPoint = PeriodTotals & { month: MonthKey };

export const EMPTY_TOTALS: PeriodTotals = { incomeCents: 0, expenseCents: 0, transactionCount: 0 };

type MonthlyRow = {
  month: MonthKey;
  type: "INCOME" | "EXPENSE";
  totalCents: number;
  count: number;
};

/**
 * Turns grouped database rows into one point per month, in the given order,
 * with zeros for months that have no transactions.
 */
export function buildMonthlySeries(months: MonthKey[], rows: MonthlyRow[]): MonthlyPoint[] {
  const byMonth = new Map<MonthKey, MonthlyPoint>(
    months.map((month) => [month, { month, ...EMPTY_TOTALS }]),
  );
  for (const row of rows) {
    const point = byMonth.get(row.month);
    if (!point) continue;
    if (row.type === "INCOME") point.incomeCents += row.totalCents;
    else point.expenseCents += row.totalCents;
    point.transactionCount += row.count;
  }
  return months.map((month) => byMonth.get(month)!);
}

export function netCents(totals: Pick<PeriodTotals, "incomeCents" | "expenseCents">): number {
  return totals.incomeCents - totals.expenseCents;
}

/** Share of income kept, as a percentage, or `null` when there was no income. */
export function savingsRate(
  totals: Pick<PeriodTotals, "incomeCents" | "expenseCents">,
): number | null {
  if (totals.incomeCents <= 0) return null;
  return (netCents(totals) / totals.incomeCents) * 100;
}

export type Change = {
  /** Difference between the two values, in the values' own unit. */
  absolute: number;
  /** Relative change in percent, or `null` when the previous value was zero. */
  percent: number | null;
};

/** Change from `previous` to `current`; `null` when either value is unknown. */
export function computeChange(current: number | null, previous: number | null): Change | null {
  if (current === null || previous === null) return null;
  const absolute = current - previous;
  const percent = previous === 0 ? null : (absolute / Math.abs(previous)) * 100;
  return { absolute, percent };
}

export type CategoryAmount = {
  categoryId: string;
  amountCents: number;
  transactionCount: number;
};

export type RankedCategory<T extends CategoryAmount> =
  | (T & { kind: "category"; share: number })
  | {
      kind: "other";
      categoryId: "other";
      amountCents: number;
      transactionCount: number;
      categoryCount: number;
      share: number;
    };

/**
 * Ranks categories by amount (largest first) and folds everything past
 * `limit` into a single "Other" entry, so a chart never needs more rows or
 * colors than it can show legibly. Shares are percentages of the total.
 */
export function rankCategories<T extends CategoryAmount>(
  items: T[],
  limit = 6,
): RankedCategory<T>[] {
  const positive = items.filter((item) => item.amountCents > 0);
  const total = positive.reduce((sum, item) => sum + item.amountCents, 0);
  if (total === 0) return [];

  const sorted = [...positive].sort(
    (a, b) => b.amountCents - a.amountCents || a.categoryId.localeCompare(b.categoryId),
  );
  // Folding a single category into "Other" would only rename it.
  const visibleCount = sorted.length > limit + 1 ? limit : sorted.length;
  const share = (amount: number) => (amount / total) * 100;

  const ranked: RankedCategory<T>[] = sorted
    .slice(0, visibleCount)
    .map((item) => ({ ...item, kind: "category" as const, share: share(item.amountCents) }));

  const rest = sorted.slice(visibleCount);
  if (rest.length > 0) {
    const amountCents = rest.reduce((sum, item) => sum + item.amountCents, 0);
    ranked.push({
      kind: "other",
      categoryId: "other",
      amountCents,
      transactionCount: rest.reduce((sum, item) => sum + item.transactionCount, 0),
      categoryCount: rest.length,
      share: share(amountCents),
    });
  }
  return ranked;
}

/**
 * A "nice" axis scale: a rounded maximum and evenly spaced ticks starting at
 * zero (steps of 1, 2, 2.5 or 5 × a power of ten), e.g. 0 / 2,000 / 4,000.
 */
export function niceScale(maxValue: number, targetTicks = 4): { max: number; ticks: number[] } {
  if (!Number.isFinite(maxValue) || maxValue <= 0) return { max: 1, ticks: [0, 1] };

  const roughStep = maxValue / targetTicks;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const step =
    [1, 2, 2.5, 5, 10].map((factor) => factor * magnitude).find((value) => value >= roughStep) ??
    10 * magnitude;
  const max = Math.ceil(maxValue / step) * step;
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, index) =>
    Number((index * step).toPrecision(12)),
  );
  return { max, ticks };
}

// --- Periods ---------------------------------------------------------------

export type ChangeDirection = "up" | "down" | "flat";
export type ChangeSentiment = "positive" | "negative" | "neutral";

const EPSILON = 1e-9;

/** Which way a change goes, treating rounding noise as no change. */
export function changeDirection(change: number): ChangeDirection {
  if (Math.abs(change) < EPSILON) return "flat";
  return change > 0 ? "up" : "down";
}

/** Whether a change is good news: depends on whether a higher value is better. */
export function changeSentiment(change: number, higherIsBetter: boolean): ChangeSentiment {
  if (Math.abs(change) < EPSILON) return "neutral";
  return change > 0 === higherIsBetter ? "positive" : "negative";
}

/** Adds the sign of `change` to an unsigned figure, e.g. "12.4%" → "+12.4%". */
export function withSign(text: string, change: number): string {
  if (Math.abs(change) < EPSILON) return text;
  return change > 0 ? `+${text}` : `-${text}`;
}

/** A half-open date range `[start, end)` with a short label for the UI. */
export type Period = { start: Date; end: Date; label: string };

function shortMonthName(date: Date, locale = "en-US") {
  return new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(date);
}

/** The earliest month the month-scoped pages can show. */
export const FIRST_MONTH: MonthKey = "2000-01";

/**
 * The month a month-scoped page shows, from its `?month=` parameter: a valid
 * `YYYY-MM` between January 2000 and the current month, falling back to the
 * current month.
 */
export function resolveMonthParam(value: string | string[] | undefined, today: Date): MonthKey {
  const current = toMonthKey(today);
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return current;
  const parsed = parseMonthKey(raw);
  if (!parsed) return current;
  const month = toMonthKey(parsed);
  return month < FIRST_MONTH || month > current ? current : month;
}

export type MonthNavigation = {
  month: MonthKey;
  label: string;
  /** `null` at the earliest supported month. */
  previousMonth: MonthKey | null;
  /** `null` for the current month: there is no data in the future to show. */
  nextMonth: MonthKey | null;
  isCurrentMonth: boolean;
};

export function getMonthNavigation(month: MonthKey, today: Date): MonthNavigation {
  const start = parseMonthKey(month);
  if (!start) throw new RangeError(`Invalid month key: ${month}`);
  const current = toMonthKey(today);
  return {
    month,
    label: formatMonthLabel(month, "long"),
    previousMonth: month > FIRST_MONTH ? toMonthKey(addMonths(start, -1)) : null,
    nextMonth: month < current ? toMonthKey(addMonths(start, 1)) : null,
    isCurrentMonth: month === current,
  };
}

/**
 * The period the dashboard's figures cover: the whole month, or month-to-date
 * (up to and including today) while the month is still in progress.
 */
export function getCurrentPeriod(month: MonthKey, today: Date): Period & { partial: boolean } {
  const start = parseMonthKey(month);
  if (!start) throw new RangeError(`Invalid month key: ${month}`);
  const end = addMonths(start, 1);
  if (toMonthKey(today) === month) {
    return { start, end: addDays(today, 1), label: "Month to date", partial: true };
  }
  return { start, end, label: "Whole month", partial: false };
}

/**
 * The period to compare against: the previous month, cut to the same number
 * of days while the selected month is still in progress, so a partial month is
 * never compared with a complete one.
 */
export function getPreviousPeriod(month: MonthKey, today: Date): Period {
  const current = parseMonthKey(month);
  if (!current) throw new RangeError(`Invalid month key: ${month}`);
  const start = addMonths(current, -1);
  const name = shortMonthName(start);
  const elapsedDays = today.getUTCDate();
  const previousLength = daysInMonth(start.getUTCFullYear(), start.getUTCMonth());

  if (toMonthKey(today) === month && elapsedDays < previousLength) {
    return {
      start,
      end: addDays(start, elapsedDays),
      label: elapsedDays === 1 ? `${name} 1` : `${name} 1–${elapsedDays}`,
    };
  }
  return { start, end: current, label: name };
}
