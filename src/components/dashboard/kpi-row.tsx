import {
  changeDirection,
  changeSentiment,
  computeChange,
  netCents,
  savingsRate,
  withSign,
} from "@/lib/analytics";
import { formatCurrency } from "@/lib/money";
import { type DashboardData } from "@/types/finance";
import { StatTile, type StatDelta } from "./stat-tile";

type KpiRowProps = {
  data: Pick<DashboardData, "current" | "previous" | "monthly">;
  currency: string;
};

const percentFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

export function KpiRow({ data, currency }: KpiRowProps) {
  const { current, previous, monthly } = data;
  const comparison = `vs ${previous.label}`;
  const hasPrevious = previous.transactionCount > 0;

  /** Percentage change for amounts, e.g. "+12.4%". */
  const percentDelta = (now: number, before: number, higherIsBetter: boolean): StatDelta | null => {
    const change = computeChange(now, before);
    if (!hasPrevious || !change || change.percent === null) return null;
    return {
      text: withSign(`${percentFormat.format(Math.abs(change.percent))}%`, change.percent),
      direction: changeDirection(change.percent),
      sentiment: changeSentiment(change.percent, higherIsBetter),
      comparison,
    };
  };

  const net = netCents(current);
  const previousNet = netCents(previous);
  const netChange = computeChange(net, previousNet);
  const netDelta: StatDelta | null =
    hasPrevious && netChange
      ? {
          text: withSign(
            formatCurrency(Math.abs(netChange.absolute), currency),
            netChange.absolute,
          ),
          direction: changeDirection(netChange.absolute),
          sentiment: changeSentiment(netChange.absolute, true),
          comparison,
        }
      : null;

  const rate = savingsRate(current);
  const rateChange = computeChange(rate, savingsRate(previous));
  const rateDelta: StatDelta | null =
    hasPrevious && rateChange
      ? {
          text: withSign(
            `${percentFormat.format(Math.abs(rateChange.absolute))} pts`,
            rateChange.absolute,
          ),
          direction: changeDirection(rateChange.absolute),
          sentiment: changeSentiment(rateChange.absolute, true),
          comparison,
        }
      : null;

  return (
    <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatTile
        label="Income"
        value={formatCurrency(current.incomeCents, currency)}
        delta={percentDelta(current.incomeCents, previous.incomeCents, true)}
        trend={monthly.map((point) => point.incomeCents)}
      />
      <StatTile
        label="Expenses"
        value={formatCurrency(current.expenseCents, currency)}
        delta={percentDelta(current.expenseCents, previous.expenseCents, false)}
        trend={monthly.map((point) => point.expenseCents)}
      />
      <StatTile
        label="Net savings"
        value={formatCurrency(net, currency, { signDisplay: "exceptZero" })}
        delta={netDelta}
        trend={monthly.map((point) => netCents(point))}
      />
      <StatTile
        label="Savings rate"
        value={rate === null ? "—" : `${percentFormat.format(rate)}%`}
        delta={rateDelta}
        note={rate === null ? "No income recorded yet" : undefined}
        trend={monthly.map((point) => savingsRate(point))}
      />
    </section>
  );
}
