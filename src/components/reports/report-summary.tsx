import { ChangeIndicator } from "@/components/shared/change-indicator";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader,
} from "@/components/ui/table";
import {
  changeDirection,
  changeSentiment,
  computeChange,
  netCents,
  savingsRate,
  withSign,
  type ChangeSentiment,
} from "@/lib/analytics";
import { formatCurrency } from "@/lib/money";
import { type MonthlyReport } from "@/types/finance";

type ChangeCell = {
  text: string;
  direction: ReturnType<typeof changeDirection>;
  sentiment: ChangeSentiment;
};

type SummaryRow = {
  label: string;
  current: string;
  previous: string;
  change: ChangeCell | null;
};

const oneDecimal = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

type ReportSummaryProps = {
  report: MonthlyReport;
  currency: string;
  /** Column heading for the report's period, e.g. "Dec 1–21" or "December". */
  periodLabel: string;
};

/** The month's key figures next to the previous period's, with the change. */
export function ReportSummary({ report, currency, periodLabel }: ReportSummaryProps) {
  const { current, previous } = report;
  const comparable = previous.transactionCount > 0;
  const money = (cents: number) => formatCurrency(cents, currency);

  const percentChange = (now: number, before: number, higherIsBetter: boolean) => {
    const change = computeChange(now, before);
    if (!comparable || change?.percent == null) return null;
    return {
      text: withSign(`${oneDecimal.format(Math.abs(change.percent))}%`, change.percent),
      direction: changeDirection(change.percent),
      sentiment: changeSentiment(change.percent, higherIsBetter),
    };
  };
  const absoluteChange = (
    now: number | null,
    before: number | null,
    format: (value: number) => string,
    sentiment: (change: number) => ChangeSentiment,
  ) => {
    const change = computeChange(now, before);
    if (!comparable || !change) return null;
    return {
      text: withSign(format(Math.abs(change.absolute)), change.absolute),
      direction: changeDirection(change.absolute),
      sentiment: sentiment(change.absolute),
    };
  };

  const rate = savingsRate(current);
  const previousRate = savingsRate(previous);
  const dailySpend = report.days > 0 ? Math.round(current.expenseCents / report.days) : 0;
  const previousDailySpend =
    report.previousDays > 0 ? Math.round(previous.expenseCents / report.previousDays) : 0;
  const ratePercent = (value: number | null) =>
    value === null ? "—" : `${oneDecimal.format(value)}%`;

  const rows: SummaryRow[] = [
    {
      label: "Income",
      current: money(current.incomeCents),
      previous: money(previous.incomeCents),
      change: percentChange(current.incomeCents, previous.incomeCents, true),
    },
    {
      label: "Expenses",
      current: money(current.expenseCents),
      previous: money(previous.expenseCents),
      change: percentChange(current.expenseCents, previous.expenseCents, false),
    },
    {
      label: "Net savings",
      current: formatCurrency(netCents(current), currency, { signDisplay: "exceptZero" }),
      previous: formatCurrency(netCents(previous), currency, { signDisplay: "exceptZero" }),
      change: absoluteChange(netCents(current), netCents(previous), money, (change) =>
        changeSentiment(change, true),
      ),
    },
    {
      label: "Savings rate",
      current: ratePercent(rate),
      previous: ratePercent(previousRate),
      change: absoluteChange(
        rate,
        previousRate,
        (value) => `${oneDecimal.format(value)} pts`,
        (change) => changeSentiment(change, true),
      ),
    },
    {
      label: "Average daily spending",
      current: money(dailySpend),
      previous: money(previousDailySpend),
      change: percentChange(dailySpend, previousDailySpend, false),
    },
    {
      label: "Transactions",
      current: String(current.transactionCount),
      previous: String(previous.transactionCount),
      change: absoluteChange(
        current.transactionCount,
        previous.transactionCount,
        String,
        () => "neutral",
      ),
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Summary</CardTitle>
        <CardDescription>
          {comparable
            ? `Compared with ${previous.label}${report.partial ? ", the same days of last month" : ""}.`
            : "There is no earlier data to compare with."}
        </CardDescription>
      </CardHeader>
      <CardContent className="px-0 pb-2">
        <Table>
          <caption className="sr-only">
            Summary for {periodLabel} compared with {previous.label}
          </caption>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-6">Metric</TableHead>
              <TableHead className="text-right">{periodLabel}</TableHead>
              <TableHead className="text-right">{previous.label}</TableHead>
              <TableHead className="pr-6 text-right">Change</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.label}>
                <TableRowHeader className="pl-6 text-foreground">{row.label}</TableRowHeader>
                <TableCell className="text-right font-medium tabular-nums">{row.current}</TableCell>
                <TableCell className="text-right text-muted-foreground tabular-nums">
                  {row.previous}
                </TableCell>
                <TableCell className="pr-6 text-right text-xs tabular-nums">
                  {row.change ? (
                    <ChangeIndicator {...row.change} className="justify-end" />
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
