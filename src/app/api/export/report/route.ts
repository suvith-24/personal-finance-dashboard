import { resolveMonthParam } from "@/lib/analytics";
import { toCsv, type CsvValue } from "@/lib/csv";
import { todayUtc } from "@/lib/dates";
import { centsToDecimalString } from "@/lib/money";
import { getSessionUser } from "@/server/auth/dal";
import { csvResponse, unauthorizedResponse } from "@/server/http";
import { getMonthlyReport } from "@/server/services/report.service";
import { type CategoryReportRow } from "@/types/finance";

const HEADER = [
  "Section",
  "Item",
  "Transactions",
  "Amount",
  "Share (%)",
  "Monthly budget",
  "Budget used (%)",
];

const percent = (value: number) => value.toFixed(1);

/** A month's report as CSV: totals first, then every expense and income category. */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const month = resolveMonthParam(
    new URL(request.url).searchParams.get("month") ?? undefined,
    todayUtc(),
  );
  const report = await getMonthlyReport(user.id, month, todayUtc());
  const { current } = report;
  const money = (cents: number) => centsToDecimalString(cents);

  const categoryRow = (section: string, row: CategoryReportRow): CsvValue[] => [
    section,
    row.category.name,
    row.transactionCount,
    money(row.amountCents),
    percent(row.share),
    row.budget ? money(row.budget.limitCents) : "",
    row.budget ? percent((row.amountCents / row.budget.limitCents) * 100) : "",
  ];

  const incomeCount = report.income.reduce((sum, row) => sum + row.transactionCount, 0);
  const expenseCount = report.expenses.reduce((sum, row) => sum + row.transactionCount, 0);

  const rows: CsvValue[][] = [
    HEADER,
    ["Summary", "Income", incomeCount, money(current.incomeCents), "", "", ""],
    ["Summary", "Expenses", expenseCount, money(current.expenseCents), "", "", ""],
    [
      "Summary",
      "Net savings",
      current.transactionCount,
      money(current.incomeCents - current.expenseCents),
      "",
      "",
      "",
    ],
    ...report.expenses.map((row) => categoryRow("Expenses", row)),
    ...report.income.map((row) => categoryRow("Income", row)),
  ];

  return csvResponse(toCsv(rows), `ledgerline-report-${month}.csv`);
}
