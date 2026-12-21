import { type CategoryColor } from "./category-palette";

/** Icon keys a category may use (mapped to icon components in the UI layer). */
export const CATEGORY_ICONS = [
  "home",
  "shopping-cart",
  "utensils",
  "car",
  "zap",
  "clapperboard",
  "shopping-bag",
  "heart-pulse",
  "repeat",
  "plane",
  "graduation-cap",
  "circle-ellipsis",
  "briefcase",
  "laptop",
  "trending-up",
  "gift",
  "coins",
  "piggy-bank",
  "wallet",
  "baby",
  "paw-print",
  "dumbbell",
] as const;

export type CategoryIcon = (typeof CATEGORY_ICONS)[number];

export type CategoryKind = "INCOME" | "EXPENSE";

export type DefaultCategory = {
  name: string;
  type: CategoryKind;
  color: CategoryColor;
  icon: CategoryIcon;
};

/** Categories created for every new account so users can start tracking immediately. */
export const DEFAULT_CATEGORIES: readonly DefaultCategory[] = [
  { name: "Housing", type: "EXPENSE", color: "blue", icon: "home" },
  { name: "Groceries", type: "EXPENSE", color: "green", icon: "shopping-cart" },
  { name: "Dining Out", type: "EXPENSE", color: "orange", icon: "utensils" },
  { name: "Transportation", type: "EXPENSE", color: "aqua", icon: "car" },
  { name: "Utilities", type: "EXPENSE", color: "yellow", icon: "zap" },
  { name: "Entertainment", type: "EXPENSE", color: "magenta", icon: "clapperboard" },
  { name: "Shopping", type: "EXPENSE", color: "violet", icon: "shopping-bag" },
  { name: "Health", type: "EXPENSE", color: "red", icon: "heart-pulse" },
  { name: "Subscriptions", type: "EXPENSE", color: "blue", icon: "repeat" },
  { name: "Travel", type: "EXPENSE", color: "aqua", icon: "plane" },
  { name: "Education", type: "EXPENSE", color: "violet", icon: "graduation-cap" },
  { name: "Other Expenses", type: "EXPENSE", color: "orange", icon: "circle-ellipsis" },
  { name: "Salary", type: "INCOME", color: "green", icon: "briefcase" },
  { name: "Freelance", type: "INCOME", color: "blue", icon: "laptop" },
  { name: "Investments", type: "INCOME", color: "violet", icon: "trending-up" },
  { name: "Gifts", type: "INCOME", color: "magenta", icon: "gift" },
  { name: "Other Income", type: "INCOME", color: "yellow", icon: "coins" },
];
