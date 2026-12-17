import { AdminPageHeader } from "@/components/admin/admin-page";

function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-xl bg-[#ECE7DF] ${className}`} />;
}

export default function AdminAnalyticsLoading() {
  return (
    <div>
      <AdminPageHeader
        eyebrow="Overview"
        title="Analytics"
        description="Live sales performance from settled payments. Every chart and KPI follows the same reporting period."
      />
      <div className="mt-5 space-y-5 xl:mt-6 xl:space-y-6">
        <div className="surface-card p-4 sm:p-5"><Skeleton className="h-10 w-full max-w-xl" /></div>
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 xl:gap-4 2xl:grid-cols-4 2xl:gap-5">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="surface-card p-5"><Skeleton className="h-4 w-24" /><Skeleton className="mt-4 h-8 w-32" /><Skeleton className="mt-4 h-4 w-28" /></div>)}
        </div>
        <div className="surface-card p-5"><Skeleton className="h-5 w-40" /><Skeleton className="mt-6 h-[320px] w-full" /></div>
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
          <div className="surface-card p-5"><Skeleton className="h-5 w-40" /><Skeleton className="mt-6 h-[300px] w-full" /></div>
          <div className="surface-card p-5"><Skeleton className="h-5 w-40" /><Skeleton className="mt-6 h-[300px] w-full" /></div>
        </div>
      </div>
    </div>
  );
}
