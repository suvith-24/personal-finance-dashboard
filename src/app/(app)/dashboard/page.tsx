import { LayoutDashboard } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/server/auth/dal";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <Suspense fallback={<Skeleton className="h-14 w-72" />}>
        <Greeting />
      </Suspense>
      <EmptyState
        icon={LayoutDashboard}
        title="Your dashboard is on its way"
        description="Analytics, charts and budget alerts will appear here once your data is connected."
      />
    </div>
  );
}

async function Greeting() {
  const user = await getCurrentUser();
  const firstName = user.name.split(" ")[0];
  return (
    <PageHeader
      title={`Welcome back, ${firstName}`}
      description="Here's an overview of your financial health."
    />
  );
}
