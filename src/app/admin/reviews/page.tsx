import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffPage } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AdminPageHeader, AdminNotice } from "@/components/admin/admin-page";
import { Badge, Stat } from "@/components/ui/card";
import { Pagination } from "@/components/storefront/pagination";
import { REVIEW_STATUS_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";
import { moderateReviewAction } from "@/app/admin/actions";

export const metadata: Metadata = {
  title: "Reviews",
  robots: { index: false, follow: false },
};

function Stars({ rating }: { rating: number }) {
  return (
    <span aria-label={`${rating} out of 5`} className="text-accent">
      {"★".repeat(rating)}
      <span className="text-line">{"★".repeat(5 - rating)}</span>
    </span>
  );
}

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string; saved?: string; error?: string }>;
}) {
  await requireStaffPage(PERMISSIONS.REVIEWS_MODERATE);
  const query = await searchParams;
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const pageSize = 20;
  const status = ["PENDING", "APPROVED", "REJECTED"].includes(query.status ?? "") ? query.status : undefined;
  const base = db.orm.public.ProductReview.where({ deletedAt: null });
  const filtered = status ? base.where({ status: status as never }) : base;

  const [reviews, totalAggregate, pendingAggregate, approvedAggregate] = await Promise.all([
    filtered
      .orderBy([(r) => r.status.asc(), (r) => r.createdAt.desc()])
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .include("product", (p) => p.select("name", "slug"))
      .include("user", (u) => u.select("name", "email"))
      .all(),
    filtered.aggregate((a) => ({ count: a.count() })),
    db.orm.public.ProductReview.where({ status: "PENDING", deletedAt: null }).aggregate((a) => ({
      count: a.count(),
    })),
    db.orm.public.ProductReview.where({ status: "APPROVED", deletedAt: null }).aggregate((a) => ({
      count: a.count(),
    })),
  ]);
  const total = totalAggregate.count;
  const pending = pendingAggregate.count;
  const approved = approvedAggregate.count;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <AdminPageHeader
        eyebrow="Marketing"
        title="Reviews"
        description="Customer reviews are moderated before they appear on product pages. Approving recalculates the product rating from approved reviews only."
      />
      <AdminNotice saved={query.saved} error={query.error} />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Awaiting review" value={pending} hint="Pending moderation" tone="clay" />
        <Stat label="Approved" value={approved} hint="Visible on product pages" />
        <Stat label="All" value={total} hint="Filtered view" tone="gold" />
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        <Link href="/admin/reviews" className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${!status ? "bg-forest text-white" : "border border-border bg-surface text-muted-foreground hover:text-forest"}`}>All</Link>
        {["PENDING", "APPROVED", "REJECTED"].map((entry) => (
          <Link key={entry} href={`/admin/reviews?status=${entry}`} className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${status === entry ? "bg-forest text-white" : "border border-border bg-surface text-muted-foreground hover:text-forest"}`}>
            {REVIEW_STATUS_LABELS[entry] ?? entry}
          </Link>
        ))}
      </div>

      <div className="space-y-3">
        {reviews.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border bg-surface px-5 py-10 text-center text-sm text-muted-foreground">No reviews match this filter.</p>
        ) : (
          reviews.map((review) => (
            <article key={review.id} className="rounded-2xl border border-border bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-forest">
                    <Link href={`/product/${review.product!.slug}`} className="hover:underline">{review.product!.name}</Link>
                  </p>
                  <p className="text-[12px] text-muted-foreground">{review.user!.name} · {review.user!.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Stars rating={review.rating} />
                  <Badge tone={review.status === "APPROVED" ? "success" : review.status === "REJECTED" ? "error" : "warning"}>
                    {REVIEW_STATUS_LABELS[review.status] ?? review.status}
                  </Badge>
                  {review.isVerifiedPurchase ? <Badge tone="forest">Verified</Badge> : null}
                </div>
              </div>
              {review.title ? <p className="mt-2 text-sm font-medium text-forest">{review.title}</p> : null}
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{review.body}</p>
              <p className="mt-2 text-[12px] text-muted-foreground">{formatDateTime(review.createdAt)}</p>

              <form action={moderateReviewAction} className="mt-3 flex flex-wrap items-end gap-2 border-t border-border pt-3">
                <input type="hidden" name="id" value={review.id} />
                <input type="hidden" name="returnTo" value="/admin/reviews" />
                <div>
                  <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Decision</label>
                  <select name="status" defaultValue={review.status} className="h-9 rounded-lg border border-border bg-surface px-2.5 text-[13px] focus:border-primary focus:outline-none">
                    <option value="APPROVED">Approve</option>
                    <option value="PENDING">Keep pending</option>
                    <option value="REJECTED">Reject</option>
                  </select>
                </div>
                <div className="min-w-[180px] flex-1">
                  <label className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Moderation note</label>
                  <input name="moderationNote" defaultValue={review.moderationNote ?? ""} className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-[13px] focus:border-primary focus:outline-none" />
                </div>
                <button type="submit" className="h-9 rounded-lg bg-forest px-4 text-[13px] font-semibold text-white">Save</button>
              </form>
            </article>
          ))
        )}
      </div>

      <div className="mt-4">
        <Pagination page={page} pageCount={pageCount} basePath="/admin/reviews" params={{ status }} />
      </div>
    </div>
  );
}
