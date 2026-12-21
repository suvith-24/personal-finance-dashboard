"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { createContext, use, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

const NavigationContext = createContext<((month: string | null) => void) | null>(null);

/**
 * Wraps the dashboard content. Changing the month keeps the current figures
 * on screen, dimmed, until the new ones arrive (no skeleton flash or layout
 * jump).
 */
export function DashboardFrame({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  function navigate(month: string | null) {
    startTransition(() => {
      router.push(month ? `${pathname}?month=${month}` : pathname, { scroll: false });
    });
  }

  return (
    <NavigationContext value={navigate}>
      <div
        aria-busy={pending}
        className="space-y-6 transition-opacity duration-200 aria-busy:opacity-60"
      >
        {children}
      </div>
    </NavigationContext>
  );
}

type MonthPickerProps = {
  label: string;
  previousMonth: string;
  /** `null` when the selected month is the current one. */
  nextMonth: string | null;
  isCurrentMonth: boolean;
};

/** The dashboard's filter row: one control that scopes every figure below it. */
export function MonthPicker({ label, previousMonth, nextMonth, isCurrentMonth }: MonthPickerProps) {
  const navigate = use(NavigationContext);
  if (!navigate) throw new Error("MonthPicker must be used inside <DashboardFrame>.");

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Month">
      <Button
        variant="outline"
        size="icon-sm"
        aria-label="Previous month"
        onClick={() => navigate(previousMonth)}
      >
        <ChevronLeft />
      </Button>
      <p className="min-w-36 text-center text-sm font-medium" aria-live="polite">
        {label}
      </p>
      <Button
        variant="outline"
        size="icon-sm"
        aria-label="Next month"
        disabled={!nextMonth}
        onClick={() => nextMonth && navigate(nextMonth)}
      >
        <ChevronRight />
      </Button>
      {isCurrentMonth ? null : (
        <Button variant="ghost" size="sm" onClick={() => navigate(null)}>
          Back to this month
        </Button>
      )}
    </div>
  );
}
