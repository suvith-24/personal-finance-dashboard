import { CircleAlert, CircleCheck, OctagonAlert, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { type BudgetStatus } from "@/lib/budgets";

type StatusMeta = {
  label: string;
  icon: LucideIcon;
  badge: "success" | "warning" | "destructive";
  /** Fill of the budget meter. On-track budgets stay neutral so attention goes to the others. */
  meter: string;
};

export const budgetStatusMeta: Record<BudgetStatus, StatusMeta> = {
  "on-track": { label: "On track", icon: CircleCheck, badge: "success", meter: "bg-primary" },
  warning: { label: "Near limit", icon: CircleAlert, badge: "warning", meter: "bg-warning" },
  exceeded: {
    label: "Over budget",
    icon: OctagonAlert,
    badge: "destructive",
    meter: "bg-destructive",
  },
};

/** Status as icon and text, so it never relies on color alone. */
export function BudgetStatusBadge({ status }: { status: BudgetStatus }) {
  const { label, icon: Icon, badge } = budgetStatusMeta[status];
  return (
    <Badge variant={badge}>
      <Icon aria-hidden="true" />
      {label}
    </Badge>
  );
}
