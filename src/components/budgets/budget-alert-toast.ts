import { toast } from "sonner";
import { describeBudgetAlert, type BudgetAlert } from "@/lib/budgets";

function localMonthKey(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

/** Shows a budget alert raised by saving a transaction. */
export function showBudgetAlertToast(
  alert: BudgetAlert,
  currency: string,
  onView: () => void,
): void {
  const { title, description } = describeBudgetAlert(alert, currency, localMonthKey());
  const show = alert.level === "exceeded" ? toast.error : toast.warning;
  show(title, {
    description,
    duration: 10_000,
    action: { label: "View budgets", onClick: onView },
  });
}
