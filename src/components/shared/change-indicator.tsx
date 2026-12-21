import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { type ChangeDirection, type ChangeSentiment } from "@/lib/analytics";
import { cn } from "@/lib/utils";

const icons = { up: TrendingUp, down: TrendingDown, flat: Minus };
const toneClass: Record<ChangeSentiment, string> = {
  positive: "text-success",
  negative: "text-destructive",
  neutral: "text-muted-foreground",
};

type ChangeIndicatorProps = {
  /** Signed, formatted change, e.g. "+12.4%" or "-$320.00". */
  text: string;
  direction: ChangeDirection;
  /** Whether the change is good news, which sets the color. */
  sentiment: ChangeSentiment;
  className?: string;
};

/** A change as arrow + signed figure, so its meaning never relies on color alone. */
export function ChangeIndicator({ text, direction, sentiment, className }: ChangeIndicatorProps) {
  const Icon = icons[direction];
  return (
    <span
      className={cn("inline-flex items-center gap-1 font-medium", toneClass[sentiment], className)}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {text}
    </span>
  );
}
