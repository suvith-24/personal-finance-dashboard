import { type CategoryIcon } from "@/config/categories";
import { type CategoryColor } from "@/config/category-palette";
import { type TransactionTypeValue } from "@/lib/validations/transaction";

/**
 * Plain, serializable shapes shared by the service layer and client
 * components. Dates are `YYYY-MM-DD` strings and amounts are integer cents.
 */

export type CategoryOption = {
  id: string;
  name: string;
  type: TransactionTypeValue;
  color: CategoryColor;
  icon: CategoryIcon;
};

export type CategoryWithUsage = CategoryOption & {
  transactionCount: number;
  hasBudget: boolean;
};

export type TransactionListItem = {
  id: string;
  type: TransactionTypeValue;
  amountCents: number;
  description: string;
  notes: string | null;
  date: string;
  category: Pick<CategoryOption, "id" | "name" | "color" | "icon">;
};

export type TransactionPage = {
  items: TransactionListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  pageCount: number;
  /** Sums over every transaction matching the filters, not just the current page. */
  totals: { incomeCents: number; expenseCents: number };
};

export type MonthlyTotals = {
  month: string;
  incomeCents: number;
  expenseCents: number;
  transactionCount: number;
};

export type PeriodSummary = {
  label: string;
  incomeCents: number;
  expenseCents: number;
  transactionCount: number;
};

export type CategorySpending =
  | {
      kind: "category";
      categoryId: string;
      name: string;
      color: CategoryOption["color"];
      icon: CategoryOption["icon"];
      amountCents: number;
      transactionCount: number;
      share: number;
    }
  | {
      kind: "other";
      categoryId: "other";
      categoryCount: number;
      amountCents: number;
      transactionCount: number;
      share: number;
    };

export type DashboardData = {
  /** The selected month, `YYYY-MM`. */
  month: string;
  /** Whether the selected month is still in progress. */
  partial: boolean;
  /** Twelve months ending with the selected month, oldest first. */
  monthly: MonthlyTotals[];
  current: PeriodSummary;
  previous: PeriodSummary;
  /** Expense categories of the selected month, largest first, tail folded into "Other". */
  spending: CategorySpending[];
  recent: TransactionListItem[];
  /** Budgets with their spending in the selected month, most used first. */
  budgets: BudgetWithSpending[];
};

export type BudgetWithSpending = {
  id: string;
  category: CategoryOption;
  limitCents: number;
  alertThreshold: number;
  /** Expenses in the budget's category during the selected month. */
  spentCents: number;
  transactionCount: number;
};

export type CategoryReportRow = {
  category: CategoryOption;
  amountCents: number;
  transactionCount: number;
  /** Share of all income or all expenses in the period, in percent. */
  share: number;
  /** The category's monthly budget, for expense categories that have one. */
  budget: { limitCents: number; alertThreshold: number } | null;
};

export type MonthlyReport = {
  month: string;
  /** Whether the month is still in progress (the report covers month to date). */
  partial: boolean;
  current: PeriodSummary;
  previous: PeriodSummary;
  /** Days the current and previous periods cover, for daily averages. */
  days: number;
  previousDays: number;
  expenses: CategoryReportRow[];
  income: CategoryReportRow[];
  largestExpenses: TransactionListItem[];
};
