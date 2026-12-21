import { Logo } from "./logo";
import { SidebarNav } from "./sidebar-nav";

/** Persistent desktop sidebar. Hidden below the `lg` breakpoint (see MobileNav). */
export function AppSidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-8 border-r bg-sidebar px-4 py-5 lg:flex print:hidden">
      <Logo href="/dashboard" className="px-2" />
      <SidebarNav />
    </aside>
  );
}
