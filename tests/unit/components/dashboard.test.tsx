import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ChartCard } from "@/components/charts/chart-card";
import { IncomeExpenseChart } from "@/components/charts/income-expense-chart";
import { KpiRow } from "@/components/dashboard/kpi-row";
import { type MonthlyTotals, type PeriodSummary } from "@/types/finance";

const monthly: MonthlyTotals[] = [
  { month: "2026-11", incomeCents: 500000, expenseCents: 300000, transactionCount: 22 },
  { month: "2026-12", incomeCents: 450000, expenseCents: 210000, transactionCount: 16 },
];

function summary(incomeCents: number, expenseCents: number, label: string): PeriodSummary {
  return { label, incomeCents, expenseCents, transactionCount: 10 };
}

function tile(label: string) {
  return screen.getByText(label, { selector: "p" }).closest("div.flex-col") as HTMLElement;
}

describe("KpiRow", () => {
  it("shows each figure with its change against the named period", () => {
    render(
      <KpiRow
        currency="USD"
        data={{
          monthly,
          current: summary(450000, 210000, "Month to date"),
          previous: summary(400000, 240000, "Nov 1–21"),
        }}
      />,
    );

    const income = within(tile("Income"));
    expect(income.getByText("$4,500.00")).toBeInTheDocument();
    expect(income.getByText("+12.5%")).toHaveClass("text-success");
    expect(income.getByText("vs Nov 1–21")).toBeInTheDocument();

    // Lower spending is good news, so a decrease is shown as positive.
    expect(within(tile("Expenses")).getByText("-12.5%")).toHaveClass("text-success");

    const net = within(tile("Net savings"));
    expect(net.getByText("+$2,400.00")).toBeInTheDocument();
    expect(net.getByText("+$800.00")).toHaveClass("text-success");

    const rate = within(tile("Savings rate"));
    expect(rate.getByText("53.3%")).toBeInTheDocument();
    expect(rate.getByText("+13.3 pts")).toHaveClass("text-success");
  });

  it("flags higher spending as negative", () => {
    render(
      <KpiRow
        currency="USD"
        data={{
          monthly,
          current: summary(450000, 300000, "Month to date"),
          previous: summary(450000, 200000, "Nov 1–21"),
        }}
      />,
    );

    expect(within(tile("Expenses")).getByText("+50.0%")).toHaveClass("text-destructive");
  });

  it("explains missing comparisons instead of inventing a change", () => {
    render(
      <KpiRow
        currency="USD"
        data={{
          monthly,
          current: summary(0, 5000, "Month to date"),
          previous: { label: "Nov 1–21", incomeCents: 0, expenseCents: 0, transactionCount: 0 },
        }}
      />,
    );

    expect(within(tile("Savings rate")).getByText("—")).toBeInTheDocument();
    expect(within(tile("Savings rate")).getByText("No income recorded yet")).toBeInTheDocument();
    expect(within(tile("Income")).getByText("No earlier data to compare")).toBeInTheDocument();
  });
});

describe("ChartCard", () => {
  it("switches between the chart and its table view", async () => {
    const user = userEvent.setup();
    render(
      <ChartCard
        title="Income vs expenses"
        legend={<span>Legend</span>}
        chart={<div>the chart</div>}
        table={<table aria-label="the table" />}
      />,
    );

    const chartButton = screen.getByRole("button", { name: "Chart view" });
    const tableButton = screen.getByRole("button", { name: "Table view" });
    expect(chartButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("the chart")).toBeInTheDocument();
    expect(screen.getByText("Legend")).toBeInTheDocument();

    await user.click(tableButton);
    expect(tableButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("table", { name: "the table" })).toBeInTheDocument();
    expect(screen.queryByText("the chart")).not.toBeInTheDocument();
    expect(screen.queryByText("Legend")).not.toBeInTheDocument();

    await user.click(chartButton);
    expect(screen.getByText("the chart")).toBeInTheDocument();
  });
});

describe("IncomeExpenseChart", () => {
  it("gives every month a focusable summary of both series", () => {
    render(<IncomeExpenseChart data={monthly} currency="USD" highlightMonth="2026-12" />);

    const months = within(
      screen.getByRole("list", { name: "Income and expenses by month" }),
    ).getAllByRole("listitem");
    expect(months).toHaveLength(2);
    expect(months[1]).toHaveAttribute("tabindex", "0");
    expect(months[1]).toHaveAccessibleName(
      "December 2026: income $4,500.00, expenses $2,100.00, net $2,400.00",
    );
  });

  it("uses round axis ticks in whole currency units", () => {
    render(<IncomeExpenseChart data={monthly} currency="USD" />);
    for (const tick of ["$0", "$2,000", "$4,000", "$6,000"]) {
      expect(screen.getByText(tick)).toBeInTheDocument();
    }
  });
});
