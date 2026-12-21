"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { mainNav, type NavItem, secondaryNav } from "@/config/navigation";
import { isActivePath } from "@/lib/navigation";
import { cn } from "@/lib/utils";

type SidebarNavProps = {
  /** Called after a link is chosen, e.g. to close the mobile drawer. */
  onNavigate?: () => void;
};

export function SidebarNav({ onNavigate }: SidebarNavProps) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="flex flex-1 flex-col gap-6">
      <NavGroup items={mainNav} pathname={pathname} onNavigate={onNavigate} />
      <div className="mt-auto">
        <NavGroup items={secondaryNav} pathname={pathname} onNavigate={onNavigate} />
      </div>
    </nav>
  );
}

function NavGroup({
  items,
  pathname,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => {
        const active = isActivePath(pathname, item.href);
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
              )}
            >
              <Icon
                className={cn(
                  "size-4.5 shrink-0",
                  active ? "text-primary" : "text-muted-foreground group-hover:text-foreground",
                )}
                aria-hidden="true"
              />
              {item.title}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
