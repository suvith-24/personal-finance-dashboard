/**
 * Money helpers. Amounts are handled as integer cents everywhere and only
 * converted to decimal strings at the edges (form inputs, formatting, CSV).
 */

/** Largest accepted amount: 10,000,000.00 (fits comfortably in a 32-bit integer column). */
export const MAX_AMOUNT_CENTS = 1_000_000_000;

const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

/**
 * Parses user input such as "1,234.5", "$42" or "0.99" into cents without
 * floating-point arithmetic. Returns `null` for anything that is not a
 * non-negative amount with at most two decimal places.
 */
export function parseAmountToCents(input: string): number | null {
  const cleaned = input.trim().replace(/^\$/, "").replace(/[\s,]/g, "");
  if (!AMOUNT_PATTERN.test(cleaned)) return null;
  const [whole = "0", fraction = ""] = cleaned.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Formats cents as a plain decimal string for inputs and CSV, e.g. 123456 → "1234.56". */
export function centsToDecimalString(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(Math.trunc(cents));
  const whole = Math.floor(absolute / 100);
  const fraction = String(absolute % 100).padStart(2, "0");
  return `${sign}${whole}.${fraction}`;
}

type FormatOptions = {
  locale?: string;
  /** Show "+" for positive values (useful for signed income/expense amounts). */
  signDisplay?: "auto" | "always" | "exceptZero" | "never";
  /** Compact notation for chart axes, e.g. "$12.5K". */
  compact?: boolean;
  /** Drop the minor units, e.g. "$1,235" (for axis ticks and rounded figures). */
  wholeUnits?: boolean;
};

const formatterCache = new Map<string, Intl.NumberFormat>();

function getFormatter(
  currency: string,
  { locale = "en-US", signDisplay = "auto", compact = false, wholeUnits = false }: FormatOptions,
) {
  const key = `${locale}|${currency}|${signDisplay}|${compact}|${wholeUnits}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      signDisplay,
      notation: compact ? "compact" : "standard",
      maximumFractionDigits: wholeUnits ? 0 : compact ? 1 : 2,
      minimumFractionDigits: wholeUnits || compact ? 0 : 2,
    });
    formatterCache.set(key, formatter);
  }
  return formatter;
}

/** Formats cents as localized currency, e.g. 123456 → "$1,234.56". */
export function formatCurrency(
  cents: number,
  currency = "USD",
  options: FormatOptions = {},
): string {
  return getFormatter(currency, options).format(cents / 100);
}

/** Percentage of `part` relative to `total`, or `null` when the total is zero. */
export function percentageOf(part: number, total: number): number | null {
  if (total === 0) return null;
  return (part / total) * 100;
}

/** The currency's symbol as it appears in formatted amounts, e.g. "$", "€", "₹". */
export function currencySymbol(currency = "USD", locale = "en-US"): string {
  const part = getFormatter(currency, { locale })
    .formatToParts(0)
    .find((item) => item.type === "currency");
  return part?.value ?? currency;
}
