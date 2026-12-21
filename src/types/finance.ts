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
