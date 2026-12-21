import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBudget } from "@/server/services/budget.service";
import { addTransactions, createUser, type TestUser } from "./fixtures";

// The signed-in user is the only stand-in; the handlers query the real database.
const session = vi.hoisted(() => ({ user: null as null | Record<string, string> }));
vi.mock("@/server/auth/dal", () => ({ getSessionUser: async () => session.user }));

const transactionsRoute = await import("@/app/api/export/transactions/route");
const reportRoute = await import("@/app/api/export/report/route");

function signIn(user: TestUser) {
  session.user = { id: user.id, name: user.name, email: user.email, currency: user.currency };
}

async function csvLines(response: Response) {
  const text = await response.text();
  return text
    .replace(/^\uFEFF/, "")
    .trimEnd()
    .split("\r\n");
}

let user: TestUser;

beforeEach(async () => {
  session.user = null;
  user = await createUser({ currency: "EUR" });
  const other = await createUser();
  await addTransactions(user, [
    { category: "Salary", type: "INCOME", amountCents: 300_000, date: "2026-11-01" },
    {
      category: "Groceries",
      amountCents: 4_550,
      date: "2026-11-03",
      description: "Market, organic",
    },
    {
      category: "Dining Out",
      amountCents: 2_000,
      date: "2026-11-04",
      description: '=HYPERLINK("x")',
      notes: "Team lunch",
    },
    { category: "Groceries", amountCents: 9_999, date: "2026-12-02", description: "Supermarket" },
  ]);
  await addTransactions(other, [
    { category: "Groceries", amountCents: 123_456, date: "2026-11-05", description: "Not mine" },
  ]);
  await createBudget(user.id, {
    categoryId: user.category("Groceries"),
    amount: 5_000,
    alertThreshold: 80,
  });
});

describe("transaction export", () => {
  it("requires a session", async () => {
    const response = await transactionsRoute.GET(
      new Request("http://x.test/api/export/transactions"),
    );
    expect(response.status).toBe(401);
  });

  it("exports only the signed-in user's transactions matching the filters", async () => {
    signIn(user);

    const response = await transactionsRoute.GET(
      new Request(
        "http://x.test/api/export/transactions?type=EXPENSE&from=2026-11-01&to=2026-11-30&sort=amount&order=desc",
      ),
    );

    expect(response.status).toBe(200);
    expect(await csvLines(response)).toEqual([
      "Date,Type,Category,Description,Notes,Amount,Currency",
      `2026-11-03,Expense,Groceries,"Market, organic",,-45.50,EUR`,
      `2026-11-04,Expense,Dining Out,"'=HYPERLINK(""x"")",Team lunch,-20.00,EUR`,
    ]);
  });
});

describe("report export", () => {
  it("exports the month's totals, categories and budget use", async () => {
    signIn(user);

    const response = await reportRoute.GET(
      new Request("http://x.test/api/export/report?month=2026-11"),
    );

    expect(response.headers.get("content-disposition")).toContain("ledgerline-report-2026-11.csv");
    expect(await csvLines(response)).toEqual([
      "Section,Item,Transactions,Amount,Share (%),Monthly budget,Budget used (%)",
      "Summary,Income,1,3000.00,,,",
      "Summary,Expenses,2,65.50,,,",
      "Summary,Net savings,3,2934.50,,,",
      "Expenses,Groceries,1,45.50,69.5,50.00,91.0",
      "Expenses,Dining Out,1,20.00,30.5,,",
      "Income,Salary,1,3000.00,100.0,,",
    ]);
  });
});
