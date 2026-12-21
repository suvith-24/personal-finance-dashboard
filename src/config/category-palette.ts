/**
 * Validated categorical palette (fixed order). Categories store the slot key,
 * and each theme renders its own validated step, so colors stay legible and
 * distinguishable for colour-vision-deficient users in light and dark mode.
 */
export const CATEGORY_COLORS = [
  "blue",
  "orange",
  "aqua",
  "yellow",
  "magenta",
  "green",
  "violet",
  "red",
] as const;

export type CategoryColor = (typeof CATEGORY_COLORS)[number];

export const categoryColorHex: Record<CategoryColor, { light: string; dark: string }> = {
  blue: { light: "#257de0", dark: "#338ced" },
  orange: { light: "#f47230", dark: "#e76624" },
  aqua: { light: "#00b894", dark: "#00a888" },
  yellow: { light: "#f2a600", dark: "#d28e05" },
  magenta: { light: "#ee7fac", dark: "#e24d8b" },
  green: { light: "#008a17", dark: "#0aac23" },
  violet: { light: "#6a4ce2", dark: "#9887ef" },
  red: { light: "#ec4647", dark: "#eb6263" },
};

export function isCategoryColor(value: string): value is CategoryColor {
  return (CATEGORY_COLORS as readonly string[]).includes(value);
}
