import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TransactionFilters } from "@/components/transactions/transaction-filters";
import { parseDateOnly } from "@/lib/dates";
import { getPeriodPresets } from "@/lib/transactions-query";
import { parseTransactionFilters } from "@/lib/validations/transaction";
import { type CategoryOption } from "@/types/finance";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
  usePathname: () => "/transactions",
}));

const categories: CategoryOption[] = [
  { id: "c_food", name: "Groceries", type: "EXPENSE", color: "green", icon: "shopping-cart" },
  { id: "c_salary", name: "Salary", type: "INCOME", color: "green", icon: "briefcase" },
];
const periods = getPeriodPresets(parseDateOnly("2026-12-21")!);

function renderFilters(params: Record<string, string> = {}) {
  return render(
    <TransactionFilters
      filters={parseTransactionFilters(params)}
      categories={categories}
      periods={periods}
    />,
  );
}

describe("TransactionFilters", () => {
  beforeEach(() => {
    push.mockReset();
    replace.mockReset();
  });

  it("updates the search term in the URL after the user stops typing", async () => {
    const user = userEvent.setup();
    renderFilters({ sort: "amount" });

    await user.type(screen.getByLabelText("Search transactions"), "coffee");

    await waitFor(() => expect(replace).toHaveBeenCalledTimes(1));
    expect(replace).toHaveBeenCalledWith("/transactions?q=coffee&sort=amount", { scroll: false });
  });

  it("filters by type and resets to the first page", async () => {
    const user = userEvent.setup();
    renderFilters({ page: "4" });

    await user.selectOptions(screen.getByLabelText("Type"), "INCOME");

    expect(push).toHaveBeenCalledWith("/transactions?type=INCOME", { scroll: false });
  });

  it("drops a category filter that does not match the new type", async () => {
    const user = userEvent.setup();
    renderFilters({ category: "c_food" });

    await user.selectOptions(screen.getByLabelText("Type"), "INCOME");

    expect(push).toHaveBeenCalledWith("/transactions?type=INCOME", { scroll: false });
  });

  it("applies a period preset as a date range", async () => {
    const user = userEvent.setup();
    renderFilters();

    await user.selectOptions(screen.getByLabelText("Period"), "last-month");

    expect(push).toHaveBeenCalledWith("/transactions?from=2026-11-01&to=2026-11-30", {
      scroll: false,
    });
  });

  it("shows date inputs for a custom range", async () => {
    const user = userEvent.setup();
    renderFilters();

    expect(screen.queryByLabelText("From")).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Period"), "custom");

    expect(screen.getByLabelText("From")).toBeInTheDocument();
    expect(screen.getByLabelText("To")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("recognizes a custom range from the URL", () => {
    renderFilters({ from: "2026-12-03", to: "2026-12-09" });

    expect(screen.getByLabelText("Period")).toHaveValue("custom");
    expect(screen.getByLabelText("From")).toHaveValue("2026-12-03");
  });

  it("clears every filter but keeps the sort order", async () => {
    const user = userEvent.setup();
    renderFilters({ q: "rent", type: "EXPENSE", sort: "amount" });

    expect(screen.getByLabelText("Search transactions")).toHaveValue("rent");
    await user.click(screen.getByRole("button", { name: "Clear" }));

    expect(push).toHaveBeenCalledWith("/transactions?sort=amount", { scroll: false });
    expect(screen.getByLabelText("Search transactions")).toHaveValue("");
  });

  it("hides the clear button when nothing is filtered", () => {
    renderFilters({ sort: "amount", page: "2" });
    expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
  });
});
