import { FileChartColumn } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { CategoryBreakdown } from "@/components/reports/category-breakdown";
import { LargestExpenses } from "@/components/reports/largest-expenses";
import { ReportActions } from "@/components/reports/report-actions";
import { ReportSummary } from "@/components/reports/report-summary";
import { MonthFrame, MonthPicker } from "@/components/shared/month-navigation";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getMonthNavigation, resolveMonthParam } from "@/lib/analytics";
import { formatDisplayDate, formatMonthLabel, todayUtc } from "@/lib/dates";
import { monthTransactionsExportHref, reportExportHref } from "@/lib/transactions-query";
import { getCurrentUser } from "@/server/auth/dal";
import { getMonthlyReport } from "@/server/services/report.service";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsPage({ searchParams }: PageProps<"/reports">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Monthly statements of your income and spending, ready to print or export."
      />
      <Suspense fallback={<ReportSkeleton />}>
        <ReportContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Column heading for the period a report covers, e.g. "Dec 1–21" or "December". */
function periodHeading(month: string, partial: boolean, days: number) {
  if (!partial) return formatMonthLabel(month, "long").split(" ")[0]!;
  const short = formatMonthLabel(month, "short").split(" ")[0]!;
  return days > 1 ? `${short} 1–${days}` : `${short} 1`;
}

async function ReportContent({
  searchParams,
}: {
  searchParams: PageProps<"/reports">["searchParams"];
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  const today = todayUtc();
  const month = resolveMonthParam(params.month, today);
  const navigation = getMonthNavigation(month, today);
  const report = await getMonthlyReport(user.id, month, today);
  const periodLabel = periodHeading(month, report.partial, report.days);

  return (
    <MonthFrame>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <MonthPicker {...navigation} />
        {report.current.transactionCount > 0 ? (
          <ReportActions
            reportHref={reportExportHref(month)}
            transactionsHref={monthTransactionsExportHref(month)}
          />
        ) : null}
      </div>

      {/* Printed copies identify themselves, since the app chrome is hidden. */}
      <div className="hidden print:block">
        <p className="text-xl font-semibold">Ledgerline · {navigation.label} report</p>
        <p className="text-sm text-muted-foreground">
          {user.name} · Generated {formatDisplayDate(today)}
        </p>
      </div>

      {report.current.transactionCount === 0 ? (
        <EmptyState
          icon={FileChartColumn}
          title={`Nothing to report for ${navigation.label}`}
          description="There are no transactions in this month. Pick another month or add transactions to see a report."
        />
      ) : (
        <>
          <div className="grid gap-6 xl:grid-cols-5">
            <div className="min-w-0 xl:col-span-3">
              <ReportSummary report={report} currency={user.currency} periodLabel={periodLabel} />
            </div>
            <div className="min-w-0 xl:col-span-2">
              <LargestExpenses items={report.largestExpenses} currency={user.currency} />
            </div>
          </div>

          <CategoryBreakdown
            title="Spending by category"
            description={`Every expense category in ${periodLabel}, with its budget where one is set.`}
            type="EXPENSE"
            rows={report.expenses}
            totalCents={report.current.expenseCents}
            month={month}
            currency={user.currency}
            emptyText="No expenses in this period."
          />
          <CategoryBreakdown
            title="Income by category"
            description={`Where your income came from in ${periodLabel}.`}
            type="INCOME"
            rows={report.income}
            totalCents={report.current.incomeCents}
            month={month}
            currency={user.currency}
            emptyText="No income in this period."
          />

          <p className="text-xs text-muted-foreground">
            Amounts in {user.currency}.
            {report.partial
              ? ` ${navigation.label} is still in progress, so this report covers ${periodLabel}.`
              : ""}
          </p>
        </>
      )}
    </MonthFrame>
  );
}

function ReportSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading report">
      <Skeleton className="h-8 w-60" />
      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="h-[420px] p-5 xl:col-span-3">
          <Skeleton className="h-full" />
        </Card>
        <Card className="h-[420px] p-5 xl:col-span-2">
          <Skeleton className="h-full" />
        </Card>
      </div>
      <Card className="h-[480px] p-5">
        <Skeleton className="h-full" />
      </Card>
    </div>
  );
}
