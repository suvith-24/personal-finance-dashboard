import {
  addDays,
  addMonths,
  formatDateOnly,
  monthRange,
  startOfMonth,
  type MonthKey,
} from "@/lib/dates";
import {
  DEFAULT_PAGE_SIZE,
  type SortField,
  type TransactionFilters,
  type TransactionTypeValue,
} from "@/lib/validations/transaction";

export const TRANSACTIONS_PATH = "/transactions";

export const TRANSACTIONS_EXPORT_PATH = "/api/export/transactions";
export const REPORT_EXPORT_PATH = "/api/export/report";

type MonthFilter = { type?: TransactionTypeValue; category?: string };

function monthQuery(month: MonthKey, { type, category }: MonthFilter): string {
  const { start, end } = monthRange(month);
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (category) params.set("category", category);
  params.set("from", formatDateOnly(start));
  // The list's date filter takes an inclusive end date.
  params.set("to", formatDateOnly(addDays(end, -1)));
  return params.toString();
}

/** Link to the transactions of one month, optionally narrowed to a type and a category. */
export function monthTransactionsHref(month: MonthKey, filter: MonthFilter = {}): string {
  return `${TRANSACTIONS_PATH}?${monthQuery(month, filter)}`;
}

/** CSV download of every transaction in one month. */
export function monthTransactionsExportHref(month: MonthKey): string {
  return `${TRANSACTIONS_EXPORT_PATH}?${monthQuery(month, {})}`;
}

/** CSV download of a month's report. */
export function reportExportHref(month: MonthKey): string {
  return `${REPORT_EXPORT_PATH}?month=${month}`;
}

/**
 * Serializes filters into a query string, omitting default values so URLs stay
 * short and shareable. Changing any filter resets to the first page unless a
 * page is given explicitly.
 */
export function buildTransactionsQuery(
  filters: TransactionFilters,
  overrides: Partial<TransactionFilters> = {},
): string {
  const resetsPage = Object.keys(overrides).some((key) => key !== "page");
  const merged: TransactionFilters = {
    ...filters,
    ...(resetsPage ? { page: 1 } : {}),
    ...overrides,
  };

  const params = new URLSearchParams();
  if (merged.q) params.set("q", merged.q);
  if (merged.type) params.set("type", merged.type);
  if (merged.category) params.set("category", merged.category);
  if (merged.from) params.set("from", formatDateOnly(merged.from));
  if (merged.to) params.set("to", formatDateOnly(merged.to));
  if (merged.sort !== "date") params.set("sort", merged.sort);
  if (merged.order !== "desc") params.set("order", merged.order);
  if (merged.page > 1) params.set("page", String(merged.page));
  if (merged.pageSize !== DEFAULT_PAGE_SIZE) params.set("pageSize", String(merged.pageSize));

  const query = params.toString();
  return query ? `?${query}` : "";
}

/** CSV download of the transactions matching `filters`, across every page. */
export function transactionsExportHref(filters: TransactionFilters): string {
  return (
    TRANSACTIONS_EXPORT_PATH +
    buildTransactionsQuery({ ...filters, page: 1, pageSize: DEFAULT_PAGE_SIZE })
  );
}

/**
 * Next sort state when a column header is clicked: the first click sorts
 * descending for numbers/dates and ascending for text; clicking the active
 * column again flips the direction.
 */
export function nextSort(
  current: Pick<TransactionFilters, "sort" | "order">,
  field: SortField,
): Pick<TransactionFilters, "sort" | "order"> {
  if (current.sort === field) {
    return { sort: field, order: current.order === "asc" ? "desc" : "asc" };
  }
  const textual = field === "description" || field === "category";
  return { sort: field, order: textual ? "asc" : "desc" };
}

/** True when any filter that narrows the result set is active. */
export function hasActiveFilters(filters: TransactionFilters): boolean {
  return Boolean(filters.q || filters.type || filters.category || filters.from || filters.to);
}

export type PeriodPreset = {
  key: "this-month" | "last-month" | "last-3-months" | "year-to-date" | "last-12-months";
  label: string;
  /** Inclusive `YYYY-MM-DD` bounds. */
  from: string;
  to: string;
};

/** Common date ranges for the period filter, relative to `today` (a UTC calendar date). */
export function getPeriodPresets(today: Date): PeriodPreset[] {
  const thisMonth = startOfMonth(today);
  const lastMonth = addMonths(thisMonth, -1);
  const yearStart = new Date(Date.UTC(today.getUTCFullYear(), 0, 1));
  const toDay = formatDateOnly(today);
  return [
    { key: "this-month", label: "This month", from: formatDateOnly(thisMonth), to: toDay },
    {
      key: "last-month",
      label: "Last month",
      from: formatDateOnly(lastMonth),
      to: formatDateOnly(addDays(thisMonth, -1)),
    },
    {
      key: "last-3-months",
      label: "Last 3 months",
      from: formatDateOnly(addMonths(thisMonth, -2)),
      to: toDay,
    },
    { key: "year-to-date", label: "Year to date", from: formatDateOnly(yearStart), to: toDay },
    {
      key: "last-12-months",
      label: "Last 12 months",
      from: formatDateOnly(addMonths(thisMonth, -11)),
      to: toDay,
    },
  ];
}

/** Which preset (if any) the current range matches: "all", a preset key, or "custom". */
export function matchPeriodPreset(
  presets: PeriodPreset[],
  from: string | undefined,
  to: string | undefined,
): PeriodPreset["key"] | "all" | "custom" {
  if (!from && !to) return "all";
  return presets.find((preset) => preset.from === from && preset.to === to)?.key ?? "custom";
}
