"use client";

import { Bell, PiggyBank } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { describeBudgetAlert, type BudgetAlert } from "@/lib/budgets";
import { cn } from "@/lib/utils";
import { budgetStatusMeta } from "./budget-status";

type BudgetAlertsMenuProps = {
  /** Current-month alerts, worst first. */
  alerts: BudgetAlert[];
  currency: string;
};

/** Header bell listing budgets that are near or over their limit this month. */
export function BudgetAlertsMenu({ alerts, currency }: BudgetAlertsMenuProps) {
  const count = alerts.length;
  const sorted = [...alerts].sort(
    (a, b) =>
      Number(b.level === "exceeded") - Number(a.level === "exceeded") ||
      b.spentCents / b.limitCents - a.spentCents / a.limitCents,
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={
            count === 0
              ? "Budget alerts: none"
              : `Budget alerts: ${count} ${count === 1 ? "budget needs" : "budgets need"} attention`
          }
        >
          <Bell />
          {count > 0 ? (
            <span
              aria-hidden="true"
              className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-none font-semibold text-white ring-2 ring-background"
            >
              {count > 9 ? "9+" : count}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span className="text-sm font-medium text-foreground">Budget alerts</span>
          <span className="text-xs font-normal">This month</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {count === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
            <PiggyBank className="size-5 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm">All your budgets are on track.</p>
          </div>
        ) : (
          sorted.map((alert) => {
            const { title, description } = describeBudgetAlert(alert, currency, alert.month);
            const { icon: Icon } = budgetStatusMeta[alert.level];
            return (
              <DropdownMenuItem key={alert.categoryName} asChild className="items-start gap-3 py-2">
                <Link href="/budgets">
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      "mt-0.5 size-4 shrink-0",
                      alert.level === "exceeded" ? "text-destructive" : "text-warning",
                    )}
                  />
                  <span className="grid gap-0.5">
                    <span className="text-sm font-medium">{title}</span>
                    <span className="text-xs text-muted-foreground">{description}</span>
                  </span>
                </Link>
              </DropdownMenuItem>
            );
          })
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/budgets" className="justify-center text-sm font-medium text-primary">
            Manage budgets
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
