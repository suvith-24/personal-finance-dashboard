import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TransactionFormDialog } from "@/components/transactions/transaction-form-dialog";
import { TransactionsProvider } from "@/components/transactions/transactions-context";
import { Button } from "@/components/ui/button";
import { type BudgetAlert } from "@/lib/budgets";
import { type FormState } from "@/lib/form-state";
import { type CategoryOption, type TransactionListItem } from "@/types/finance";

type ActionResult = FormState & { budgetAlert?: BudgetAlert };
const createTransactionAction = vi.fn<(data: FormData) => Promise<ActionResult>>();
const updateTransactionAction = vi.fn<(id: string, data: FormData) => Promise<ActionResult>>();
const toastSuccess = vi.fn();
const toastWarning = vi.fn();
const toastError = vi.fn();
const push = vi.fn();

vi.mock("@/server/actions/transaction.actions", () => ({
  createTransactionAction: (data: FormData) => createTransactionAction(data),
  updateTransactionAction: (id: string, data: FormData) => updateTransactionAction(id, data),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (message: string) => toastSuccess(message),
    warning: (...args: unknown[]) => toastWarning(...args),
    error: (...args: unknown[]) => toastError(...args),
  },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const categories: CategoryOption[] = [
  { id: "c_food", name: "Groceries", type: "EXPENSE", color: "green", icon: "shopping-cart" },
  { id: "c_rent", name: "Housing", type: "EXPENSE", color: "blue", icon: "home" },
  { id: "c_salary", name: "Salary", type: "INCOME", color: "green", icon: "briefcase" },
];

function renderDialog(transaction?: TransactionListItem) {
  return render(
    <TransactionsProvider categories={categories} currency="USD">
      <TransactionFormDialog
        transaction={transaction}
        trigger={<Button>{transaction ? "Edit" : "New"}</Button>}
      />
    </TransactionsProvider>,
  );
}

async function openDialog(user: ReturnType<typeof userEvent.setup>, label = "New") {
  await user.click(screen.getByRole("button", { name: label }));
  return screen.findByRole("dialog");
}

function categoryOptions(dialog: HTMLElement) {
  const select = within(dialog).getByLabelText("Category");
  return within(select)
    .getAllByRole("option")
    .map((option) => option.textContent);
}

describe("TransactionFormDialog", () => {
  beforeEach(() => {
    createTransactionAction.mockReset();
    updateTransactionAction.mockReset();
    toastSuccess.mockReset();
  });

  it("validates in the browser before calling the server", async () => {
    const user = userEvent.setup();
    renderDialog();
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole("button", { name: "Add transaction" }));

    expect(within(dialog).getByText("Enter an amount.")).toBeInTheDocument();
    expect(within(dialog).getByText("Choose a category.")).toBeInTheDocument();
    expect(within(dialog).getByText("Add a short description.")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Amount")).toHaveAttribute("aria-invalid", "true");
    expect(createTransactionAction).not.toHaveBeenCalled();
  });

  it("clears a field's error as soon as it is edited", async () => {
    const user = userEvent.setup();
    renderDialog();
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole("button", { name: "Add transaction" }));
    await user.type(within(dialog).getByLabelText("Amount"), "1");

    expect(within(dialog).queryByText("Enter an amount.")).not.toBeInTheDocument();
    expect(within(dialog).getByText("Add a short description.")).toBeInTheDocument();
  });

  it("only offers categories of the selected type", async () => {
    const user = userEvent.setup();
    renderDialog();
    const dialog = await openDialog(user);

    expect(categoryOptions(dialog)).toEqual(["Choose a category", "Groceries", "Housing"]);

    await user.click(within(dialog).getByRole("radio", { name: "Income" }));
    expect(categoryOptions(dialog)).toEqual(["Choose a category", "Salary"]);
  });

  it("submits a new transaction, confirms it and closes", async () => {
    createTransactionAction.mockResolvedValue({ status: "success", message: "Transaction added." });
    const user = userEvent.setup();
    renderDialog();
    const dialog = await openDialog(user);

    await user.type(within(dialog).getByLabelText("Amount"), "1,250.75");
    await user.selectOptions(within(dialog).getByLabelText("Category"), "c_rent");
    await user.type(within(dialog).getByLabelText("Description"), "December rent");
    await user.click(within(dialog).getByRole("button", { name: "Add transaction" }));

    expect(createTransactionAction).toHaveBeenCalledTimes(1);
    const submitted = Object.fromEntries(createTransactionAction.mock.calls[0]![0]);
    expect(submitted).toMatchObject({
      type: "EXPENSE",
      amount: "1,250.75",
      categoryId: "c_rent",
      description: "December rent",
      notes: "",
    });
    expect(submitted.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(toastSuccess).toHaveBeenCalledWith("Transaction added.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("warns when the new expense pushes a budget past its alert level", async () => {
    createTransactionAction.mockResolvedValue({
      status: "success",
      message: "Transaction added.",
      budgetAlert: {
        level: "warning",
        categoryName: "Groceries",
        spentCents: 50_127,
        limitCents: 60_000,
        month: "2000-01",
      },
    });
    const user = userEvent.setup();
    renderDialog();
    const dialog = await openDialog(user);

    await user.type(within(dialog).getByLabelText("Amount"), "200");
    await user.selectOptions(within(dialog).getByLabelText("Category"), "c_food");
    await user.type(within(dialog).getByLabelText("Description"), "Big shop");
    await user.click(within(dialog).getByRole("button", { name: "Add transaction" }));

    expect(toastSuccess).toHaveBeenCalledWith("Transaction added.");
    expect(toastWarning).toHaveBeenCalledWith(
      "Groceries budget is 83% used",
      expect.objectContaining({
        description: "$501.27 spent of $600.00 in January 2000.",
        action: expect.objectContaining({ label: "View budgets" }),
      }),
    );
    expect(toastError).not.toHaveBeenCalled();

    const { action } = toastWarning.mock.calls[0]![1] as { action: { onClick: () => void } };
    action.onClick();
    expect(push).toHaveBeenCalledWith("/budgets");
  });

  it("shows errors returned by the server and stays open", async () => {
    createTransactionAction.mockResolvedValue({
      status: "error",
      fieldErrors: { categoryId: ["That category no longer exists."] },
    });
    const user = userEvent.setup();
    renderDialog();
    const dialog = await openDialog(user);

    await user.type(within(dialog).getByLabelText("Amount"), "20");
    await user.selectOptions(within(dialog).getByLabelText("Category"), "c_food");
    await user.type(within(dialog).getByLabelText("Description"), "Market");
    await user.click(within(dialog).getByRole("button", { name: "Add transaction" }));

    expect(await within(dialog).findByText("That category no longer exists.")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Description")).toHaveValue("Market");
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("prefills an existing transaction and saves changes to it", async () => {
    updateTransactionAction.mockResolvedValue({
      status: "success",
      message: "Transaction updated.",
    });
    const user = userEvent.setup();
    renderDialog({
      id: "tx_9",
      type: "INCOME",
      amountCents: 545000,
      description: "Monthly salary",
      notes: "December",
      date: "2026-12-01",
      category: { id: "c_salary", name: "Salary", color: "green", icon: "briefcase" },
    });
    const dialog = await openDialog(user, "Edit");

    expect(within(dialog).getByRole("radio", { name: "Income" })).toBeChecked();
    expect(within(dialog).getByLabelText("Amount")).toHaveValue("5450.00");
    expect(within(dialog).getByLabelText("Category")).toHaveValue("c_salary");
    expect(within(dialog).getByLabelText("Date")).toHaveValue("2026-12-01");

    await user.clear(within(dialog).getByLabelText("Amount"));
    await user.type(within(dialog).getByLabelText("Amount"), "5600");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    expect(updateTransactionAction).toHaveBeenCalledWith("tx_9", expect.any(FormData));
    expect(updateTransactionAction.mock.calls[0]![1].get("amount")).toBe("5600");
  });
});
