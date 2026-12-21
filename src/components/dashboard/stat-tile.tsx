import { Sparkline } from "@/components/charts/sparkline";
import { ChangeIndicator } from "@/components/shared/change-indicator";
import { Card } from "@/components/ui/card";
import { type ChangeDirection, type ChangeSentiment } from "@/lib/analytics";

export type StatDelta = {
  /** Signed, formatted change, e.g. "+12.4%" or "-$320". */
  text: string;
  direction: ChangeDirection;
  /** Whether this direction is good for the reader (e.g. lower expenses). */
  sentiment: ChangeSentiment;
  /** What the change is measured against, e.g. "vs Nov 1–21". */
  comparison: string;
};

type StatTileProps = {
  label: string;
  value: string;
  delta?: StatDelta | null;
  /** Shown instead of a delta when there is nothing to compare. */
  note?: string;
  trend?: (number | null)[];
};

/**
 * KPI tile: label, value, change against a named period and a 12-month
 * sparkline. The change pairs an arrow and a signed figure with its color, so
 * it never relies on color alone.
 */
export function StatTile({ label, value, delta, note, trend }: StatTileProps) {
  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted-foreground">{label}</p>
        {trend ? <Sparkline values={trend} className="w-20" /> : null}
      </div>
      <p className="truncate text-2xl font-semibold tracking-tight">{value}</p>
      {delta ? (
        <p className="flex flex-wrap items-center gap-x-1.5 text-xs">
          <ChangeIndicator {...delta} />
          <span className="text-muted-foreground">{delta.comparison}</span>
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">{note ?? "No earlier data to compare"}</p>
      )}
    </Card>
  );
}
