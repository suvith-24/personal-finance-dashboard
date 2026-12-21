/**
 * Budget rules. A budget is a monthly spending limit for one expense
 * category, with an alert threshold expressed as a percentage of the limit.
 * Everything here is pure so it can be shared by the server (alerts) and the
 * browser (toasts, form hints).
 */
import { formatMonthLabel } from "@/lib/dates";
import { formatCurrency } from "@/lib/money";

export const BUDGET_STATUSES = ["on-track", "warning", "exceeded"] as const;
export type BudgetStatus = (typeof BUDGET_STATUSES)[number];

/** Alert levels a user can pick, as a percentage of the limit. */
export const ALERT_THRESHOLDS = [50, 60, 70, 75, 80, 85, 90, 95, 100] as const;
export const DEFAULT_ALERT_THRESHOLD = 80;

export type BudgetFigures = {
  spentCents: number;
  limitCents: number;
  /** Percentage of the limit at which the budget counts as nearing it. */
  alertThreshold: number;
};

export type BudgetProgress = {
  /** Share of the limit spent, not capped at 100. */
  percent: number;
  /** Limit minus spending; negative once the budget is exceeded. */
  remainingCents: number;
  status: BudgetStatus;
};

const statusRank: Record<BudgetStatus, number> = { "on-track": 0, warning: 1, exceeded: 2 };

/**
 * `exceeded` once spending is above the limit, `warning` from the alert
 * threshold up to and including the limit itself, otherwise `on-track`.
 * Integer math avoids rounding at the boundaries.
 */
export function getBudgetStatus({
  spentCents,
  limitCents,
  alertThreshold,
}: BudgetFigures): BudgetStatus {
  if (spentCents > limitCents) return "exceeded";
  if (spentCents * 100 >= limitCents * alertThreshold && spentCents > 0) return "warning";
  return "on-track";
}

export function getBudgetProgress(figures: BudgetFigures): BudgetProgress {
  const { spentCents, limitCents } = figures;
  return {
    percent: limitCents > 0 ? (spentCents / limitCents) * 100 : 0,
    remainingCents: limitCents - spentCents,
    status: getBudgetStatus(figures),
  };
}

/** Spending at which the alert threshold is reached. */
export function thresholdAmountCents(limitCents: number, alertThreshold: number): number {
  return Math.round((limitCents * alertThreshold) / 100);
}

/**
 * Month-end spending if the current daily pace continues. Only meaningful
 * once part of the month has passed; returns `null` before `minDays`.
 */
export function projectMonthEnd(
  spentCents: number,
  elapsedDays: number,
  totalDays: number,
  minDays = 5,
): number | null {
  if (elapsedDays < minDays || elapsedDays >= totalDays) return null;
  return Math.round((spentCents / elapsedDays) * totalDays);
}

export type BudgetAlert = {
  level: Exclude<BudgetStatus, "on-track">;
  categoryName: string;
  spentCents: number;
  limitCents: number;
  /** `YYYY-MM` the alert applies to. */
  month: string;
};

/**
 * The alert to raise when spending in a budgeted category moves from
 * `beforeCents` to `afterCents`: only when it crosses into a worse status,
 * so the same warning is not repeated on every new expense.
 */
export function detectBudgetAlert(
  budget: Omit<BudgetFigures, "spentCents"> & { categoryName: string; month: string },
  beforeCents: number,
  afterCents: number,
): BudgetAlert | null {
  const before = getBudgetStatus({ ...budget, spentCents: beforeCents });
  const after = getBudgetStatus({ ...budget, spentCents: afterCents });
  if (after === "on-track" || statusRank[after] <= statusRank[before]) return null;
  return {
    level: after,
    categoryName: budget.categoryName,
    spentCents: afterCents,
    limitCents: budget.limitCents,
    month: budget.month,
  };
}

const percentFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Title and supporting text for an alert toast or notification. */
export function describeBudgetAlert(alert: BudgetAlert, currency: string, currentMonth?: string) {
  const spent = formatCurrency(alert.spentCents, currency);
  const limit = formatCurrency(alert.limitCents, currency);
  const when =
    alert.month === currentMonth ? "this month" : `in ${formatMonthLabel(alert.month, "long")}`;

  if (alert.level === "exceeded") {
    const over = formatCurrency(alert.spentCents - alert.limitCents, currency);
    return {
      title: `${alert.categoryName} is over budget`,
      description: `${spent} spent of ${limit} ${when}, ${over} over the limit.`,
    };
  }
  const percent = alert.limitCents > 0 ? (alert.spentCents / alert.limitCents) * 100 : 0;
  return {
    title: `${alert.categoryName} budget is ${percentFormat.format(Math.floor(percent))}% used`,
    description: `${spent} spent of ${limit} ${when}.`,
  };
}
