"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { ApiError, errorMessage } from "@/lib/api/http";
import { getDashboardSummary } from "@/lib/api/dashboard";
import type { DashboardSummary } from "@/lib/api/types";
import { BlockerList } from "@/components/dashboard/blocker-list";
import { SummaryCell } from "@/components/dashboard/stat-card";

function DashboardSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true">
      <p className="sr-only" role="status">
        Loading dashboard
      </p>
      <div
        className="overflow-hidden rounded-lg border border-ink-200 bg-surface"
        aria-hidden="true"
      >
        <div className="-mt-px -ml-px grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className={[
                "animate-pulse border-t border-l border-ink-100 bg-surface p-4 sm:p-5",
                index === 3 && "sm:col-span-2 xl:col-span-1",
                index === 4 && "col-span-2 sm:col-span-1",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <div className="h-3 w-20 rounded bg-ink-100" />
              <div className="mt-2 h-7 w-12 rounded bg-ink-100" />
              <div className="mt-2 h-3 w-32 rounded bg-ink-100" />
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-4" aria-hidden="true">
        <div className="h-6 w-48 animate-pulse rounded bg-ink-100" />
        <div className="animate-pulse divide-y divide-ink-100 rounded-lg border border-ink-200 bg-surface">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 px-4 py-3.5">
              <div className="h-4 w-28 rounded bg-ink-100" />
              <div className="h-4 flex-1 rounded bg-ink-100" />
              <div className="hidden h-4 w-24 rounded bg-ink-100 sm:block" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DashboardView() {
  const router = useRouter();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const next = await getDashboardSummary(controller.signal);
        if (controller.signal.aborted) return;
        setSummary(next);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
          return;
        }
        setError(errorMessage(err));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void load();
    return () => controller.abort();
  }, [reloadKey, router]);

  const refresh = () => setReloadKey((key) => key + 1);

  const totals = summary?.totals;
  const showSkeleton = loading && !summary;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description="Who is blocking close right now."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            loading={loading}
          >
            Refresh
          </Button>
        }
      />

      {error ? (
        <Alert tone="danger" title="Couldn't load the dashboard">
          <div className="space-y-3">
            <p>{error}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={refresh}
              loading={loading}
            >
              Retry
            </Button>
          </div>
        </Alert>
      ) : null}

      {showSkeleton ? <DashboardSkeleton /> : null}

      {summary && totals && !showSkeleton ? (
        <div className="space-y-8" aria-busy={loading || undefined}>
          <section aria-label="Firm totals">
            <div className="overflow-hidden rounded-lg border border-ink-200 bg-surface">
              <div className="-mt-px -ml-px grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5">
                <SummaryCell
                  label="Active clients"
                  value={totals.active_clients}
                  hint="Clients marked active in your firm."
                />
                <SummaryCell
                  label="Open requests"
                  value={totals.open_requests}
                  hint="Sent or in progress with clients."
                />
                <SummaryCell
                  label="Overdue requests"
                  value={totals.overdue_requests}
                  hint={
                    totals.overdue_requests > 0
                      ? "Open requests past their due date."
                      : "No open requests are past due."
                  }
                  tone={totals.overdue_requests > 0 ? "danger" : "default"}
                />
                <SummaryCell
                  label="Waiting on clients"
                  value={totals.pending_items}
                  hint="Documents pending or needing changes."
                  className="sm:col-span-2 xl:col-span-1"
                />
                <SummaryCell
                  label="Awaiting your review"
                  value={totals.awaiting_review_items}
                  hint="Uploads ready for your review."
                  className="col-span-2 sm:col-span-1"
                />
              </div>
            </div>
          </section>

          <BlockerList blockers={summary.blockers} />
        </div>
      ) : null}
    </div>
  );
}
