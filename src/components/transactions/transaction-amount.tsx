import { formatCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";
import { type TransactionTypeValue } from "@/lib/validations/transaction";

type TransactionAmountProps = {
  type: TransactionTypeValue;
  amountCents: number;
  currency: string;
  className?: string;
};

/**
 * Signed amount: income is shown as "+$1,200.00", expenses as "-$45.00". The
 * sign carries the meaning, so color is only a supporting cue.
 */
export function TransactionAmount({
  type,
  amountCents,
  currency,
  className,
}: TransactionAmountProps) {
  const signed = type === "INCOME" ? amountCents : -amountCents;
  return (
    <span
      className={cn(
        "font-medium whitespace-nowrap tabular-nums",
        type === "INCOME" ? "text-success" : "text-foreground",
        className,
      )}
    >
      {formatCurrency(signed, currency, { signDisplay: "always" })}
    </span>
  );
}
