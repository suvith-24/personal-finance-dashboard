import { toCsv } from "@/lib/csv";
import { formatDateOnly } from "@/lib/dates";
import { centsToDecimalString } from "@/lib/money";
import { parseTransactionFilters } from "@/lib/validations/transaction";
import { getSessionUser } from "@/server/auth/dal";
import { csvResponse, searchParamsRecord, unauthorizedResponse } from "@/server/http";
import { listTransactionsForExport } from "@/server/services/transaction.service";

const HEADER = ["Date", "Type", "Category", "Description", "Notes", "Amount", "Currency"];

/**
 * Transactions as CSV. Accepts the same query parameters as the
 * transactions list (search, type, category, date range, sort), so an export
 * contains exactly what the list shows, across every page.
 */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const params = new URL(request.url).searchParams;
  const filters = parseTransactionFilters(searchParamsRecord(params));
  const transactions = await listTransactionsForExport(user.id, filters);

  const rows = transactions.map((transaction) => [
    transaction.date,
    transaction.type === "INCOME" ? "Income" : "Expense",
    transaction.category.name,
    transaction.description,
    transaction.notes ?? "",
    // Signed, so a column sum gives the net amount.
    centsToDecimalString(
      transaction.type === "EXPENSE" ? -transaction.amountCents : transaction.amountCents,
    ),
    user.currency,
  ]);

  const range =
    filters.from && filters.to
      ? `-${formatDateOnly(filters.from)}-to-${formatDateOnly(filters.to)}`
      : "";
  return csvResponse(toCsv([HEADER, ...rows]), `ledgerline-transactions${range}.csv`);
}
