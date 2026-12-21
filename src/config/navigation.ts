import {
  ArrowLeftRight,
  FileChartColumn,
  LayoutDashboard,
  type LucideIcon,
  PiggyBank,
  Settings,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  description: string;
};

export const mainNav: NavItem[] = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    description: "Overview of your finances",
  },
  {
    title: "Transactions",
    href: "/transactions",
    icon: ArrowLeftRight,
    description: "Income and expenses",
  },
  {
    title: "Budgets",
    href: "/budgets",
    icon: PiggyBank,
    description: "Monthly spending limits",
  },
  {
    title: "Reports",
    href: "/reports",
    icon: FileChartColumn,
    description: "Monthly reports and exports",
  },
];

export const secondaryNav: NavItem[] = [
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
    description: "Profile and categories",
  },
];
