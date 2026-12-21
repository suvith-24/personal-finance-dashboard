import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Compose Tailwind class names, resolving conflicts so the last utility wins
 * (e.g. `cn("p-2", condition && "p-4")` yields `p-4` when the condition is true).
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
