import { beforeEach, describe, expect, it, vi } from "vitest";
import { type MonthlyReport, type TransactionListItem } from "@/types/finance";

const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  listTransactionsForExport: vi.fn(),
  getMonthlyReport: vi.fn(),
}));
vi.mock("@/server/auth/dal", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@/server/services/transaction.service", () => ({
  listTransactionsForExport: mocks.listTransactionsForExport,
}));
vi.mock("@/server/services/report.service", () => ({ getMonthlyReport: mocks.getMonthlyReport }));

const transactionsRoute = await import("@/app/api/export/transactions/route");
const reportRoute = await import("@/app/api/export/report/route");

const user = { id: "user_1", name: "Alex", email: "alex@example.com", currency: "EUR" };
const category = {
  id: "c_food",
  name: "Groceries",
  color: "green",
  icon: "shopping-cart",
} as const;

function transaction(overrides: Partial<TransactionListItem>): TransactionListItem {
  return {
    id: "t_1",
    type: "EXPENSE",
    amountCents: 1250,
    description: "Lunch",
    notes: null,
    date: "2026-12-03",
    category,
    ...overrides,
  };
}

/** Body text without the byte order mark. */
async function csvText(response: Response) {
  const bytes = new Uint8Array(await response.arrayBuffer());
  expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
  return new TextDecoder().decode(bytes.slice(3));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date("2026-12-21T12:00:00Z"), toFake: ["Date"] });
  mocks.getSessionUser.mockResolvedValue(user);
});

describe("GET /api/export/transactions", () => {
  it("rejects a request without a session", async () => {
    mocks.getSessionUser.mockResolvedValue(null);

    const response = await transactionsRoute.GET(
      new Request("http://x.test/api/export/transactions"),
    );

    expect(response.status).toBe(401);
    expect(mocks.listTransactionsForExport).not.toHaveBeenCalled();
  });

  it("exports the filtered transactions as a CSV download", async () => {
    mocks.listTransactionsForExport.mockResolvedValue([
      transaction({ description: "Lunch, with team", notes: "=1+1" }),
      transaction({ id: "t_2", type: "INCOME", amountCents: 500_000, description: "Salary" }),
    ]);

    const response = await transactionsRoute.GET(
      new Request(
        "http://x.test/api/export/transactions?type=EXPENSE&from=2026-12-01&to=2026-12-31&page=4",
      ),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="ledgerline-transactions-2026-12-01-to-2026-12-31.csv"',
    );
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await csvText(response)).toBe(
      [
        "Date,Type,Category,Description,Notes,Amount,Currency",
        `2026-12-03,Expense,Groceries,"Lunch, with team",'=1+1,-12.50,EUR`,
        "2026-12-03,Income,Groceries,Salary,,5000.00,EUR",
        "",
      ].join("\r\n"),
    );

    const [userId, filters] = mocks.listTransactionsForExport.mock.calls[0]!;
    expect(userId).toBe("user_1");
    expect(filters).toMatchObject({ type: "EXPENSE", sort: "date", order: "desc" });
  });
});

describe("GET /api/export/report", () => {
  const report: MonthlyReport = {
    month: "2026-11",
    partial: false,
    current: {
      label: "Whole month",
      incomeCents: 500_000,
      expenseCents: 200_000,
      transactionCount: 8,
    },
    previous: { label: "Oct", incomeCents: 0, expenseCents: 0, transactionCount: 0 },
    days: 30,
    previousDays: 31,
    expenses: [
      {
        category: { ...category, type: "EXPENSE" },
        amountCents: 200_000,
        transactionCount: 7,
        share: 100,
        budget: { limitCents: 150_000, alertThreshold: 80 },
      },
    ],
    income: [
      {
        category: {
          id: "c_salary",
          name: "Salary",
          type: "INCOME",
          color: "aqua",
          icon: "briefcase",
        },
        amountCents: 500_000,
        transactionCount: 1,
        share: 100,
        budget: null,
      },
    ],
    largestExpenses: [],
  };

  it("rejects a request without a session", async () => {
    mocks.getSessionUser.mockResolvedValue(null);
    const response = await reportRoute.GET(new Request("http://x.test/api/export/report"));
    expect(response.status).toBe(401);
  });

  it("exports totals and every category for the requested month", async () => {
    mocks.getMonthlyReport.mockResolvedValue(report);

    const response = await reportRoute.GET(
      new Request("http://x.test/api/export/report?month=2026-11"),
    );

    expect(mocks.getMonthlyReport).toHaveBeenCalledWith("user_1", "2026-11", expect.any(Date));
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="ledgerline-report-2026-11.csv"',
    );
    expect(await csvText(response)).toBe(
      [
        "Section,Item,Transactions,Amount,Share (%),Monthly budget,Budget used (%)",
        "Summary,Income,1,5000.00,,,",
        "Summary,Expenses,7,2000.00,,,",
        "Summary,Net savings,8,3000.00,,,",
        "Expenses,Groceries,7,2000.00,100.0,1500.00,133.3",
        "Income,Salary,1,5000.00,100.0,,",
        "",
      ].join("\r\n"),
    );
  });

  it("falls back to the current month for an invalid month", async () => {
    mocks.getMonthlyReport.mockResolvedValue({ ...report, month: "2026-12" });

    await reportRoute.GET(new Request("http://x.test/api/export/report?month=2099-01"));

    expect(mocks.getMonthlyReport).toHaveBeenCalledWith("user_1", "2026-12", expect.any(Date));
  });
});
