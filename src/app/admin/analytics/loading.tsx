import { AdminPageHeader } from "@/components/admin/admin-page";
import { AnalyticsDashboardSkeleton } from "@/components/admin/analytics/analytics-dashboard";

export default function AdminAnalyticsLoading() {
  return (
    <div>
      <AdminPageHeader
        eyebrow="Overview"
        title="Analytics"
        description="Live sales performance from settled payments. Every chart and KPI follows the same reporting period."
      />
      <AnalyticsDashboardSkeleton />
    </div>
  );
}
