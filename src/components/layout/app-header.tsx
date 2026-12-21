import { type ReactNode } from "react";
import { MobileNav } from "./mobile-nav";
import { ThemeToggle } from "./theme-toggle";

type AppHeaderProps = {
  /** Right-aligned actions rendered before the theme toggle (e.g. alerts, user menu). */
  actions?: ReactNode;
};

export function AppHeader({ actions }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/70 sm:px-6 print:hidden">
      <MobileNav />
      <div className="ml-auto flex items-center gap-1.5">
        <ThemeToggle />
        {actions}
      </div>
    </header>
  );
}
