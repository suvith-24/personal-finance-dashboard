import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BudgetAlertsMenu } from "@/components/budgets/budget-alerts-menu";
import { BudgetCard } from "@/components/budgets/budget-card";
import { BudgetFormDialog } from "@/components/budgets/budget-form-dialog";
import { Button } from "@/components/ui/button";
import { type FormState } from "@/lib/form-state";
import { type BudgetWithSpending, type CategoryOption } from "@/types/finance";

const createBudgetAction = vi.fn<(data: FormData) => Promise<FormState>>();
const updateBudgetAction = vi.fn<(id: string, data: FormData) => Promise<FormState>>();
const toastSuccess = vi.fn();

vi.mock("@/server/actions/budget.actions", () => ({
  createBudgetAction: (data: FormData) => createBudgetAction(data),
  updateBudgetAction: (id: string, data: FormData) => updateBudgetAction(id, data),
  deleteBudgetAction: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: (message: string) => toastSuccess(message) } }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const groceries: CategoryOption = {
  id: "c_food",
  name: "Groceries",
  type: "EXPENSE",
  color: "green",
  icon: "shopping-cart",
};

function budget(overrides: Partial<BudgetWithSpending> = {}): BudgetWithSpending {
  return {
    id: "b_food",
    category: groceries,
    limitCents: 60_000,
    alertThreshold: 80,
    spentCents: 30_000,
    transactionCount: 4,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("BudgetCard", () => {
  it("shows spending against the limit with an on-track status", () => {
    render(<BudgetCard budget={budget()} month="2026-12" currency="USD" />);

    expect(screen.getByText("$300.00")).toBeInTheDocument();
    expect(screen.getByText("of $600.00")).toBeInTheDocument();
    expect(screen.getByText("On track")).toBeInTheDocument();
    expect(screen.getByText("$300.00 left")).toBeInTheDocument();
    expect(screen.getByText("50% used · alert at 80%")).toBeInTheDocument();
    expect(screen.getByRole("meter", { name: "Groceries budget" })).toHaveAttribute(
      "aria-valuetext",
      "$300.00 of $600.00 spent (50%)",
    );
  });

  it("flags an overspend with the amount over", () => {
    render(<BudgetCard budget={budget({ spentCents: 75_000 })} month="2026-12" currency="USD" />);

    expect(screen.getByText("Over budget")).toBeInTheDocument();
    expect(screen.getByText("$150.00 over")).toBeInTheDocument();
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "100");
  });

  it("forecasts an overspend while the month is in progress", () => {
    const { rerender } = render(
      <BudgetCard
        budget={budget({ spentCents: 40_000 })}
        month="2026-12"
        currency="USD"
        pace={{ elapsedDays: 10, totalDays: 31 }}
      />,
    );
    expect(
      screen.getByText("At this pace you’ll spend about $1,240.00 by the end of the month."),
    ).toBeInTheDocument();

    // No forecast for a past month.
    rerender(<BudgetCard budget={budget({ spentCents: 40_000 })} month="2026-11" currency="USD" />);
    expect(screen.queryByText(/At this pace/)).not.toBeInTheDocument();
  });
});

describe("BudgetFormDialog", () => {
  async function openCreateDialog(categories: CategoryOption[] = [groceries]) {
    const user = userEvent.setup();
    render(
      <BudgetFormDialog
        currency="USD"
        availableCategories={categories}
        trigger={<Button>New budget</Button>}
      />,
    );
    await user.click(screen.getByRole("button", { name: "New budget" }));
    return { user, dialog: screen.getByRole("dialog") };
  }

  it("validates before calling the server", async () => {
    const { user, dialog } = await openCreateDialog();

    await user.click(within(dialog).getByRole("button", { name: "Create budget" }));

    expect(within(dialog).getByText("Choose a category.")).toBeInTheDocument();
    expect(within(dialog).getByText("Enter an amount.")).toBeInTheDocument();
    expect(createBudgetAction).not.toHaveBeenCalled();
  });

  it("explains the alert level in money and creates the budget", async () => {
    createBudgetAction.mockResolvedValue({ status: "success", message: "Budget created." });
    const { user, dialog } = await openCreateDialog();

    await user.selectOptions(within(dialog).getByLabelText("Category"), "c_food");
    await user.type(within(dialog).getByLabelText("Monthly limit"), "600");
    await user.selectOptions(within(dialog).getByLabelText("Alert me at"), "90");
    expect(
      within(dialog).getByText("You'll be alerted once spending reaches $540.00."),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Create budget" }));

    expect(Object.fromEntries(createBudgetAction.mock.calls[0]![0])).toEqual({
      categoryId: "c_food",
      amount: "600",
      alertThreshold: "90",
    });
    expect(toastSuccess).toHaveBeenCalledWith("Budget created.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("explains when every category already has a budget", async () => {
    const { dialog } = await openCreateDialog([]);

    expect(
      within(dialog).getByText("Every expense category already has a budget."),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Create budget" })).toBeDisabled();
  });

  it("edits the limit of an existing budget", async () => {
    updateBudgetAction.mockResolvedValue({ status: "success", message: "Budget updated." });
    const user = userEvent.setup();
    render(<BudgetFormDialog budget={budget()} currency="USD" open onOpenChange={() => {}} />);
    const dialog = screen.getByRole("dialog");

    expect(within(dialog).queryByLabelText("Category")).not.toBeInTheDocument();
    const limit = within(dialog).getByLabelText("Monthly limit");
    expect(limit).toHaveValue("600.00");
    await user.clear(limit);
    await user.type(limit, "650");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    expect(updateBudgetAction).toHaveBeenCalledWith("b_food", expect.any(FormData));
    expect(Object.fromEntries(updateBudgetAction.mock.calls[0]![1])).toMatchObject({
      amount: "650",
      alertThreshold: "80",
    });
  });
});

describe("BudgetAlertsMenu", () => {
  it("announces how many budgets need attention and lists them", async () => {
    const user = userEvent.setup();
    render(
      <BudgetAlertsMenu
        currency="USD"
        alerts={[
          {
            level: "warning",
            categoryName: "Dining Out",
            spentCents: 27_337,
            limitCents: 30_000,
            month: "2026-12",
          },
          {
            level: "exceeded",
            categoryName: "Shopping",
            spentCents: 41_233,
            limitCents: 30_000,
            month: "2026-12",
          },
        ]}
      />,
    );

    const trigger = screen.getByRole("button", {
      name: "Budget alerts: 2 budgets need attention",
    });
    await user.click(trigger);

    const items = screen.getAllByRole("menuitem");
    // Overspends come first.
    expect(items[0]).toHaveTextContent("Shopping is over budget");
    expect(items[0]).toHaveTextContent(
      "$412.33 spent of $300.00 this month, $112.33 over the limit.",
    );
    expect(items[1]).toHaveTextContent("Dining Out budget is 91% used");
  });

  it("reassures when every budget is on track", async () => {
    const user = userEvent.setup();
    render(<BudgetAlertsMenu currency="USD" alerts={[]} />);

    await user.click(screen.getByRole("button", { name: "Budget alerts: none" }));
    expect(screen.getByText("All your budgets are on track.")).toBeInTheDocument();
  });
});
