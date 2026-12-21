import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { Sparkline } from "@/components/charts/sparkline";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type StatDelta = {
  /** Signed, formatted change, e.g. "+12.4%" or "-$320". */
  text: string;
  direction: "up" | "down" | "flat";
  /** Whether this direction is good for the reader (e.g. lower expenses). */
  sentiment: "positive" | "negative" | "neutral";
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

const deltaIcons = { up: TrendingUp, down: TrendingDown, flat: Minus };
const sentimentClass = {
  positive: "text-success",
  negative: "text-destructive",
  neutral: "text-muted-foreground",
};

/**
 * KPI tile: label, value, change against a named period and a 12-month
 * sparkline. The change pairs an arrow and a signed figure with its color, so
 * it never relies on color alone.
 */
export function StatTile({ label, value, delta, note, trend }: StatTileProps) {
  const Icon = delta ? deltaIcons[delta.direction] : null;
  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted-foreground">{label}</p>
        {trend ? <Sparkline values={trend} className="w-20" /> : null}
      </div>
      <p className="truncate text-2xl font-semibold tracking-tight">{value}</p>
      {delta && Icon ? (
        <p className="flex flex-wrap items-center gap-x-1.5 text-xs">
          <span
            className={cn(
              "inline-flex items-center gap-1 font-medium",
              sentimentClass[delta.sentiment],
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            {delta.text}
          </span>
          <span className="text-muted-foreground">{delta.comparison}</span>
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">{note ?? "No earlier data to compare"}</p>
      )}
    </Card>
  );
}
