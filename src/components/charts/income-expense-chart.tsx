import { niceScale } from "@/lib/analytics";
import { formatMonthLabel, parseMonthKey } from "@/lib/dates";
import { formatCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";
import { type MonthlyTotals } from "@/types/finance";

const PLOT_HEIGHT = 224;

type IncomeExpenseChartProps = {
  data: MonthlyTotals[];
  currency: string;
  /** Month to emphasize on the axis (the dashboard's selected month). */
  highlightMonth?: string;
};

function monthParts(month: string) {
  const date = parseMonthKey(month);
  const format = (options: Intl.DateTimeFormatOptions) =>
    date ? new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(date) : month;
  return {
    narrow: format({ month: "narrow" }),
    short: format({ month: "short" }),
    year: date ? date.getUTCFullYear() : null,
    isJanuary: date ? date.getUTCMonth() === 0 : false,
  };
}

/**
 * Grouped columns of monthly income (series 1, blue) and expenses (series 2,
 * orange). Built from plain HTML so it renders on the server and resizes with
 * its container. Each month is a focusable band with a tooltip listing both
 * series, so readers aim at a month rather than at a thin bar.
 */
export function IncomeExpenseChart({ data, currency, highlightMonth }: IncomeExpenseChartProps) {
  const maxValue = Math.max(0, ...data.flatMap((point) => [point.incomeCents, point.expenseCents]));
  const scale = niceScale(maxValue, 4);
  // Full figures below 10,000 units; compact once the axis reaches it.
  const compact = scale.max >= 1_000_000;
  const tickLabel = (value: number) =>
    formatCurrency(value, currency, compact ? { compact: true } : { wholeUnits: true });
  const percent = (value: number) => (value / scale.max) * 100;

  return (
    <div className="flex gap-3">
      {/* Y axis */}
      <div
        className="relative w-12 shrink-0 text-right"
        style={{ height: PLOT_HEIGHT }}
        aria-hidden="true"
      >
        {scale.ticks.map((tick) => (
          <span
            key={tick}
            className="absolute right-0 translate-y-1/2 text-[11px] text-muted-foreground tabular-nums"
            style={{ bottom: `${percent(tick)}%` }}
          >
            {tickLabel(tick)}
          </span>
        ))}
      </div>

      <div className="min-w-0 flex-1">
        <div className="relative" style={{ height: PLOT_HEIGHT }}>
          {/* Gridlines: solid hairlines; the baseline one step darker. */}
          {scale.ticks.map((tick) => (
            <div
              key={tick}
              aria-hidden="true"
              className={cn(
                "absolute inset-x-0 border-t",
                tick === 0 ? "border-chart-axis" : "border-chart-grid",
              )}
              style={{ bottom: `${percent(tick)}%` }}
            />
          ))}

          <ol className="absolute inset-0 flex" aria-label="Income and expenses by month">
            {data.map((point, index) => {
              const label = formatMonthLabel(point.month, "long");
              const net = point.incomeCents - point.expenseCents;
              // Beside the hovered month, on the side with more room, inside the plot.
              const side = index < data.length / 2 ? "left-full ml-2" : "right-full mr-2";
              return (
                <li
                  key={point.month}
                  tabIndex={0}
                  aria-label={`${label}: income ${formatCurrency(point.incomeCents, currency)}, expenses ${formatCurrency(point.expenseCents, currency)}, net ${formatCurrency(net, currency)}`}
                  className="group relative flex flex-1 cursor-default items-end justify-center gap-[2px] rounded-t-md outline-none hover:bg-muted/60 focus:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Bar
                    value={point.incomeCents}
                    percent={percent(point.incomeCents)}
                    className="bg-chart-income"
                  />
                  <Bar
                    value={point.expenseCents}
                    percent={percent(point.expenseCents)}
                    className="bg-chart-expense"
                  />

                  <div
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute top-2 z-20 hidden w-48 rounded-lg border bg-popover p-3 text-xs text-popover-foreground shadow-lg group-hover:block group-focus:block",
                      side,
                    )}
                  >
                    <p className="mb-2 text-muted-foreground">{label}</p>
                    <TooltipRow
                      keyClassName="bg-chart-income"
                      value={formatCurrency(point.incomeCents, currency)}
                      label="Income"
                    />
                    <TooltipRow
                      keyClassName="bg-chart-expense"
                      value={formatCurrency(point.expenseCents, currency)}
                      label="Expenses"
                    />
                    <div className="mt-2 flex items-baseline justify-between gap-3 border-t pt-2">
                      <span className="font-semibold tabular-nums">
                        {formatCurrency(net, currency, { signDisplay: "exceptZero" })}
                      </span>
                      <span className="text-muted-foreground">Net</span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {/* X axis */}
        <div className="mt-2 flex" aria-hidden="true">
          {data.map((point, index) => {
            const parts = monthParts(point.month);
            const highlighted = point.month === highlightMonth;
            const showYear = index === 0 || parts.isJanuary;
            return (
              <div
                key={point.month}
                className={cn(
                  "flex-1 text-center text-[11px] leading-tight text-muted-foreground",
                  highlighted && "font-semibold text-foreground",
                )}
              >
                <span className="sm:hidden">{parts.narrow}</span>
                <span className="hidden sm:inline">{parts.short}</span>
                <span className="block h-3.5 text-[10px]">{showYear ? parts.year : ""}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Bar({ value, percent, className }: { value: number; percent: number; className: string }) {
  if (value <= 0) return <span className="w-[min(32%,20px)]" />;
  return (
    <span
      className={cn("w-[min(32%,20px)] rounded-t-[4px]", className)}
      style={{ height: `${percent}%`, minHeight: 2 }}
    />
  );
}

function TooltipRow({
  keyClassName,
  value,
  label,
}: {
  keyClassName: string;
  value: string;
  label: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-0.5">
      <span className="flex items-center gap-2">
        <span className={cn("h-0.5 w-3 rounded-full", keyClassName)} />
        <span className="font-semibold tabular-nums">{value}</span>
      </span>
      <span className="text-muted-foreground">{label}</span>
    </div>
  );
}

/** The chart's table-view twin. */
export function IncomeExpenseTable({
  data,
  currency,
}: {
  data: MonthlyTotals[];
  currency: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Income and expenses by month</caption>
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground uppercase">
            <th scope="col" className="py-2 pr-4 font-medium">
              Month
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">
              Income
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">
              Expenses
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Net
            </th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {[...data].reverse().map((point) => (
            <tr key={point.month} className="border-b last:border-0">
              <th scope="row" className="py-2 pr-4 text-left font-normal">
                {formatMonthLabel(point.month, "short")}
              </th>
              <td className="py-2 pr-4 text-right">
                {formatCurrency(point.incomeCents, currency)}
              </td>
              <td className="py-2 pr-4 text-right">
                {formatCurrency(point.expenseCents, currency)}
              </td>
              <td className="py-2 text-right font-medium">
                {formatCurrency(point.incomeCents - point.expenseCents, currency, {
                  signDisplay: "exceptZero",
                })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
