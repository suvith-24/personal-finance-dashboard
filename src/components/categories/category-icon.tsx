import {
  Baby,
  Briefcase,
  Car,
  CircleEllipsis,
  Clapperboard,
  Coins,
  Dumbbell,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Laptop,
  type LucideIcon,
  PawPrint,
  PiggyBank,
  Plane,
  Repeat,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
} from "lucide-react";
import { type CategoryIcon as CategoryIconKey } from "@/config/categories";
import { type CategoryColor } from "@/config/category-palette";
import { cn } from "@/lib/utils";
import { categoryChipClass } from "./category-styles";

export const categoryIcons: Record<CategoryIconKey, LucideIcon> = {
  home: House,
  "shopping-cart": ShoppingCart,
  utensils: Utensils,
  car: Car,
  zap: Zap,
  clapperboard: Clapperboard,
  "shopping-bag": ShoppingBag,
  "heart-pulse": HeartPulse,
  repeat: Repeat,
  plane: Plane,
  "graduation-cap": GraduationCap,
  "circle-ellipsis": CircleEllipsis,
  briefcase: Briefcase,
  laptop: Laptop,
  "trending-up": TrendingUp,
  gift: Gift,
  coins: Coins,
  "piggy-bank": PiggyBank,
  wallet: Wallet,
  baby: Baby,
  "paw-print": PawPrint,
  dumbbell: Dumbbell,
};

export function CategoryIcon({ icon, className }: { icon: CategoryIconKey; className?: string }) {
  const Icon = categoryIcons[icon] ?? CircleEllipsis;
  return <Icon className={className} aria-hidden="true" />;
}

type CategoryChipProps = {
  color: CategoryColor;
  icon: CategoryIconKey;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const chipSizes = {
  sm: "size-6 rounded-md [&_svg]:size-3.5",
  md: "size-8 rounded-lg [&_svg]:size-4",
  lg: "size-10 rounded-xl [&_svg]:size-5",
};

/** Decorative colored tile with the category icon; always pair it with the category name. */
export function CategoryChip({ color, icon, size = "md", className }: CategoryChipProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center",
        chipSizes[size],
        categoryChipClass[color],
        className,
      )}
    >
      <CategoryIcon icon={icon} />
    </span>
  );
}

type CategoryLabelProps = {
  category: { name: string; color: CategoryColor; icon: CategoryIconKey };
  className?: string;
};

/** Category chip followed by its name (text stays in the foreground color). */
export function CategoryLabel({ category, className }: CategoryLabelProps) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      <CategoryChip color={category.color} icon={category.icon} size="sm" />
      <span className="truncate">{category.name}</span>
    </span>
  );
}
