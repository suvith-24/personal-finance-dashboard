import { Suspense } from "react";
import { BudgetAlertsMenu } from "@/components/budgets/budget-alerts-menu";
import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { UserMenu } from "@/components/layout/user-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { todayUtc } from "@/lib/dates";
import { getCurrentUser } from "@/server/auth/dal";
import { listBudgetAlerts } from "@/server/services/budget.service";

/**
 * Shell for the signed-in area. The sidebar and header are static, so they are
 * prerendered into the instant-loading App Shell; anything that reads the
 * session streams in behind a Suspense boundary.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          actions={
            <>
              <Suspense fallback={<Skeleton className="size-9 rounded-md" />}>
                <HeaderBudgetAlerts />
              </Suspense>
              <Suspense fallback={<Skeleton className="size-9 rounded-full" />}>
                <HeaderUserMenu />
              </Suspense>
            </>
          }
        />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

async function HeaderBudgetAlerts() {
  const user = await getCurrentUser();
  const alerts = await listBudgetAlerts(user.id, todayUtc());
  return <BudgetAlertsMenu alerts={alerts} currency={user.currency} />;
}

async function HeaderUserMenu() {
  const user = await getCurrentUser();
  return <UserMenu user={{ name: user.name, email: user.email }} />;
}
