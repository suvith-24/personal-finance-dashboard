import { z } from "zod";
import { addDays, parseDateOnly, todayUtc } from "@/lib/dates";
import { MAX_AMOUNT_CENTS, parseAmountToCents } from "@/lib/money";

export const TRANSACTION_TYPES = ["INCOME", "EXPENSE"] as const;
export type TransactionTypeValue = (typeof TRANSACTION_TYPES)[number];

const EARLIEST_DATE = new Date(Date.UTC(2000, 0, 1));

/** Amount entered as text (e.g. "1,234.50"), validated and converted to cents. */
export const amountSchema = z
  .string({ error: "Enter an amount." })
  .trim()
  .min(1, { error: "Enter an amount." })
  .transform((value, ctx) => {
    const cents = parseAmountToCents(value);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: "Enter a valid amount, e.g. 42.50." });
      return z.NEVER;
    }
    if (cents <= 0) {
      ctx.addIssue({ code: "custom", message: "Amount must be greater than zero." });
      return z.NEVER;
    }
    if (cents > MAX_AMOUNT_CENTS) {
      ctx.addIssue({ code: "custom", message: "Amount is too large." });
      return z.NEVER;
    }
    return cents;
  });

/** Calendar date entered as YYYY-MM-DD; allows up to one year in the future for planned items. */
export const transactionDateSchema = z
  .string({ error: "Choose a date." })
  .trim()
  .transform((value, ctx) => {
    const date = parseDateOnly(value);
    if (!date) {
      ctx.addIssue({ code: "custom", message: "Choose a valid date." });
      return z.NEVER;
    }
    if (date < EARLIEST_DATE || date > addDays(todayUtc(), 366)) {
      ctx.addIssue({ code: "custom", message: "Choose a date between 2000 and next year." });
      return z.NEVER;
    }
    return date;
  });

export const transactionInputSchema = z.object({
  type: z.enum(TRANSACTION_TYPES, { error: "Choose income or expense." }),
  amount: amountSchema,
  categoryId: z
    .string({ error: "Choose a category." })
    .trim()
    .min(1, { error: "Choose a category." })
    .max(40, { error: "Choose a category." }),
  date: transactionDateSchema,
  description: z
    .string({ error: "Add a short description." })
    .trim()
    .min(1, { error: "Add a short description." })
    .max(120, { error: "Keep the description under 120 characters." }),
  notes: z
    .string()
    .trim()
    .max(500, { error: "Keep notes under 500 characters." })
    .optional()
    .transform((value) => (value ? value : undefined)),
});

export type TransactionInput = z.infer<typeof transactionInputSchema>;
export type TransactionField = keyof z.input<typeof transactionInputSchema>;

// --- List filters (URL search params) -----------------------------------

export const SORT_FIELDS = ["date", "amount", "description", "category"] as const;
export type SortField = (typeof SORT_FIELDS)[number];
export const PAGE_SIZES = [10, 20, 50] as const;
export const DEFAULT_PAGE_SIZE = 20;

const optionalDateParam = z
  .string()
  .optional()
  .transform((value) => (value ? (parseDateOnly(value) ?? undefined) : undefined))
  .catch(undefined);

/**
 * Lenient schema for the transactions URL: unknown or malformed values fall back
 * to defaults instead of erroring, so a hand-edited URL never breaks the page.
 */
export const transactionFiltersSchema = z
  .object({
    q: z
      .string()
      .trim()
      .max(100)
      .optional()
      .transform((value) => value || undefined)
      .catch(undefined),
    type: z.enum(TRANSACTION_TYPES).optional().catch(undefined),
    category: z.string().trim().min(1).max(40).optional().catch(undefined),
    from: optionalDateParam,
    to: optionalDateParam,
    sort: z.enum(SORT_FIELDS).default("date").catch("date"),
    order: z.enum(["asc", "desc"]).default("desc").catch("desc"),
    page: z.coerce.number().int().min(1).max(100_000).default(1).catch(1),
    pageSize: z.coerce
      .number()
      .int()
      .refine((value) => (PAGE_SIZES as readonly number[]).includes(value))
      .default(DEFAULT_PAGE_SIZE)
      .catch(DEFAULT_PAGE_SIZE),
  })
  .transform((filters) => {
    // Accept a reversed range rather than returning nothing.
    if (filters.from && filters.to && filters.from > filters.to) {
      return { ...filters, from: filters.to, to: filters.from };
    }
    return filters;
  });

export type TransactionFilters = z.infer<typeof transactionFiltersSchema>;

type SearchParamsRecord = Record<string, string | string[] | undefined>;

/** Parses Next.js `searchParams`, taking the first value of repeated keys. */
export function parseTransactionFilters(params: SearchParamsRecord): TransactionFilters {
  const first = (key: string) => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };
  return transactionFiltersSchema.parse({
    q: first("q"),
    type: first("type"),
    category: first("category"),
    from: first("from"),
    to: first("to"),
    sort: first("sort"),
    order: first("order"),
    page: first("page"),
    pageSize: first("pageSize"),
  });
}
