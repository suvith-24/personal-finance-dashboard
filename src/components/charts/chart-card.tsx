"use client";

import { ChartColumn, Table2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type ChartCardProps = {
  title: string;
  description?: string;
  /** Legend or other header content, shown beside the title. */
  legend?: ReactNode;
  chart: ReactNode;
  /** Accessible table with the same data as the chart. */
  table: ReactNode;
  /** Content below the chart in both views (totals, links). */
  footer?: ReactNode;
  className?: string;
};

/**
 * Card for a chart with a "table view" twin: every value in the chart is
 * also available as a plain table, for screen readers, keyboard users and
 * anyone who prefers numbers to shapes.
 */
export function ChartCard({
  title,
  description,
  legend,
  chart,
  table,
  footer,
  className,
}: ChartCardProps) {
  const [view, setView] = useState<"chart" | "table">("chart");

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
        <div className="min-w-0 space-y-1">
          <CardTitle>{title}</CardTitle>
          {description ? <CardDescription>{description}</CardDescription> : null}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <div className="flex rounded-md border p-0.5" role="group" aria-label={`${title} view`}>
            <ViewButton
              label="Chart view"
              active={view === "chart"}
              onClick={() => setView("chart")}
              icon={<ChartColumn className="size-3.5" aria-hidden="true" />}
            />
            <ViewButton
              label="Table view"
              active={view === "table"}
              onClick={() => setView("table")}
              icon={<Table2 className="size-3.5" aria-hidden="true" />}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        {view === "chart" && legend ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">{legend}</div>
        ) : null}
        {/* A flex column, so a chart can grow when the card is stretched by its row. */}
        <div className="flex flex-1 flex-col">{view === "chart" ? chart : table}</div>
        {footer}
      </CardContent>
    </Card>
  );
}

function ViewButton({
  label,
  active,
  onClick,
  icon,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={cn(
        "flex size-7 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        active && "bg-muted text-foreground",
      )}
    >
      {icon}
    </button>
  );
}

/** Legend entry: a swatch shaped like the mark (a rect for bars) and a text label. */
export function LegendItem({ label, swatchClassName }: { label: string; swatchClassName: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <span aria-hidden="true" className={cn("size-2.5 rounded-[3px]", swatchClassName)} />
      {label}
    </span>
  );
}
