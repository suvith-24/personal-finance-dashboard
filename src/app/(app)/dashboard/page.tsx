import { LayoutDashboard } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="An overview of your financial health." />
      <EmptyState
        icon={LayoutDashboard}
        title="Your dashboard is on its way"
        description="Analytics, charts and budget alerts will appear here once your data is connected."
      />
    </div>
  );
}
