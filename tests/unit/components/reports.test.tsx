import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryBreakdown } from "@/components/reports/category-breakdown";
import { ReportSummary } from "@/components/reports/report-summary";
import { type MonthlyReport } from "@/types/finance";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const report: MonthlyReport = {
  month: "2026-12",
  partial: true,
  current: {
    label: "Month to date",
    incomeCents: 500_000,
    expenseCents: 210_000,
    transactionCount: 30,
  },
  previous: {
    label: "Nov 1–21",
    incomeCents: 400_000,
    expenseCents: 240_000,
    transactionCount: 26,
  },
  days: 21,
  previousDays: 21,
  expenses: [
    {
      category: {
        id: "c_shop",
        name: "Shopping",
        type: "EXPENSE",
        color: "violet",
        icon: "shopping-bag",
      },
      amountCents: 41_233,
      transactionCount: 3,
      share: 75,
      budget: { limitCents: 30_000, alertThreshold: 80 },
    },
    {
      category: {
        id: "c_health",
        name: "Health",
        type: "EXPENSE",
        color: "red",
        icon: "heart-pulse",
      },
      amountCents: 13_744,
      transactionCount: 2,
      share: 25,
      budget: null,
    },
  ],
  income: [],
  largestExpenses: [],
};

function row(name: string) {
  return screen.getByRole("rowheader", { name }).closest("tr") as HTMLElement;
}

describe("ReportSummary", () => {
  it("compares each figure with the previous period", () => {
    render(<ReportSummary report={report} currency="USD" periodLabel="Dec 1–21" />);

    expect(screen.getByRole("columnheader", { name: "Dec 1–21" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Nov 1–21" })).toBeInTheDocument();

    const income = within(row("Income"));
    expect(income.getByText("$5,000.00")).toBeInTheDocument();
    expect(income.getByText("+25.0%")).toHaveClass("text-success");

    // Spending less is good news.
    expect(within(row("Expenses")).getByText("-12.5%")).toHaveClass("text-success");
    expect(within(row("Net savings")).getByText("+$1,300.00")).toHaveClass("text-success");
    expect(within(row("Savings rate")).getByText("+18.0 pts")).toBeInTheDocument();
    expect(within(row("Average daily spending")).getByText("$100.00")).toBeInTheDocument();
    expect(within(row("Transactions")).getByText("+4")).toHaveClass("text-muted-foreground");
  });

  it("shows no change when there is nothing to compare", () => {
    render(
      <ReportSummary
        report={{ ...report, previous: { ...report.previous, transactionCount: 0 } }}
        currency="USD"
        periodLabel="Dec 1–21"
      />,
    );

    expect(screen.getByText("There is no earlier data to compare with.")).toBeInTheDocument();
    expect(within(row("Income")).getByText("—")).toBeInTheDocument();
  });
});

describe("CategoryBreakdown", () => {
  it("lists categories with share, budget status and a total", () => {
    render(
      <CategoryBreakdown
        title="Spending by category"
        description="Every expense category."
        type="EXPENSE"
        rows={report.expenses}
        totalCents={54_977}
        month="2026-12"
        currency="USD"
        emptyText="No expenses."
      />,
    );

    const shopping = within(row("Shopping"));
    expect(shopping.getByText("$412.33")).toBeInTheDocument();
    expect(shopping.getByText("75.0%")).toBeInTheDocument();
    expect(shopping.getByText("137% of $300.00")).toBeInTheDocument();
    expect(shopping.getByText("Over budget")).toBeInTheDocument();
    expect(shopping.getByRole("link", { name: "Shopping" })).toHaveAttribute(
      "href",
      "/transactions?type=EXPENSE&category=c_shop&from=2026-12-01&to=2026-12-31",
    );

    expect(within(row("Health")).getByText("—")).toBeInTheDocument();

    const total = within(row("Total"));
    expect(total.getByText("5")).toBeInTheDocument();
    expect(total.getByText("$549.77")).toBeInTheDocument();
  });

  it("says so when there is nothing to list", () => {
    render(
      <CategoryBreakdown
        title="Income by category"
        description="Where income came from."
        type="INCOME"
        rows={[]}
        totalCents={0}
        month="2026-12"
        currency="USD"
        emptyText="No income in this period."
      />,
    );
    expect(screen.getByText("No income in this period.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
