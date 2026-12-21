import { type CategoryColor } from "@/config/category-palette";

/**
 * Static class names per palette slot. Written out in full so Tailwind can
 * detect them; the colors come from the `--cat-*` tokens, which have separate
 * validated light and dark steps.
 */
export const categoryChipClass: Record<CategoryColor, string> = {
  blue: "bg-cat-blue/15 text-cat-blue",
  orange: "bg-cat-orange/15 text-cat-orange",
  aqua: "bg-cat-aqua/15 text-cat-aqua",
  yellow: "bg-cat-yellow/15 text-cat-yellow",
  magenta: "bg-cat-magenta/15 text-cat-magenta",
  green: "bg-cat-green/15 text-cat-green",
  violet: "bg-cat-violet/15 text-cat-violet",
  red: "bg-cat-red/15 text-cat-red",
};

export const categorySwatchClass: Record<CategoryColor, string> = {
  blue: "bg-cat-blue",
  orange: "bg-cat-orange",
  aqua: "bg-cat-aqua",
  yellow: "bg-cat-yellow",
  magenta: "bg-cat-magenta",
  green: "bg-cat-green",
  violet: "bg-cat-violet",
  red: "bg-cat-red",
};

export const categoryColorLabel: Record<CategoryColor, string> = {
  blue: "Blue",
  orange: "Orange",
  aqua: "Aqua",
  yellow: "Yellow",
  magenta: "Magenta",
  green: "Green",
  violet: "Violet",
  red: "Red",
};
