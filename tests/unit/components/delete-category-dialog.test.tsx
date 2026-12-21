import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DeleteCategoryDialog } from "@/components/settings/delete-category-dialog";
import { type FormState } from "@/lib/form-state";
import { type CategoryWithUsage } from "@/types/finance";

const deleteCategoryAction =
  vi.fn<(id: string, reassignTo?: string) => Promise<FormState<"reassignTo">>>();
const toastSuccess = vi.fn();
vi.mock("@/server/actions/category.actions", () => ({
  deleteCategoryAction: (id: string, reassignTo?: string) => deleteCategoryAction(id, reassignTo),
}));
vi.mock("sonner", () => ({ toast: { success: (message: string) => toastSuccess(message) } }));

const base = { color: "blue", icon: "home", hasBudget: false } as const;
const categories: CategoryWithUsage[] = [
  { ...base, id: "c_dining", name: "Dining Out", type: "EXPENSE", transactionCount: 4 },
  { ...base, id: "c_food", name: "Groceries", type: "EXPENSE", transactionCount: 10 },
  { ...base, id: "c_salary", name: "Salary", type: "INCOME", transactionCount: 2 },
];

function renderDialog(category: CategoryWithUsage, onOpenChange = vi.fn()) {
  render(
    <DeleteCategoryDialog
      category={category}
      categories={categories}
      open
      onOpenChange={onOpenChange}
    />,
  );
  return { dialog: screen.getByRole("alertdialog"), onOpenChange };
}

describe("DeleteCategoryDialog", () => {
  beforeEach(() => {
    deleteCategoryAction.mockReset();
    toastSuccess.mockReset();
  });

  it("deletes an unused category after confirmation", async () => {
    deleteCategoryAction.mockResolvedValue({ status: "success", message: "Category deleted." });
    const user = userEvent.setup();
    const { dialog, onOpenChange } = renderDialog({ ...categories[0]!, transactionCount: 0 });

    await user.click(within(dialog).getByRole("button", { name: "Delete category" }));

    expect(deleteCategoryAction).toHaveBeenCalledWith("c_dining", undefined);
    expect(toastSuccess).toHaveBeenCalledWith("Category deleted.");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("only offers categories of the same type as the destination", () => {
    const { dialog } = renderDialog(categories[0]!);
    const options = within(within(dialog).getByLabelText("Move transactions to"))
      .getAllByRole("option")
      .map((option) => option.textContent);
    expect(options).toEqual(["Choose a category", "Groceries"]);
  });

  it("requires a destination before deleting a category in use", async () => {
    const user = userEvent.setup();
    const { dialog } = renderDialog(categories[0]!);

    await user.click(within(dialog).getByRole("button", { name: "Move and delete" }));

    expect(
      within(dialog).getByText("Choose a category to move the transactions to."),
    ).toBeInTheDocument();
    expect(deleteCategoryAction).not.toHaveBeenCalled();
  });

  it("moves the transactions to the chosen category", async () => {
    deleteCategoryAction.mockResolvedValue({ status: "success", message: "Category deleted." });
    const user = userEvent.setup();
    const { dialog } = renderDialog(categories[0]!);

    await user.selectOptions(within(dialog).getByLabelText("Move transactions to"), "c_food");
    await user.click(within(dialog).getByRole("button", { name: "Move and delete" }));

    expect(deleteCategoryAction).toHaveBeenCalledWith("c_dining", "c_food");
  });

  it("blocks deletion when there is nowhere to move the transactions", () => {
    const { dialog } = renderDialog(categories[2]!);
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Create another income category first",
    );
    expect(within(dialog).getByRole("button", { name: "Move and delete" })).toBeDisabled();
  });

  it("warns that the category's budget is deleted too", () => {
    const { dialog } = renderDialog({ ...categories[1]!, hasBudget: true });
    expect(dialog).toHaveTextContent("Its budget will be deleted too.");
  });
});
