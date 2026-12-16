"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  IconAlert,
  IconClients,
  IconFile,
  IconRequests,
  IconSearch,
} from "@/components/ui/icons";
import { ApiError, errorMessage } from "@/lib/api/http";
import { getDashboardSummary } from "@/lib/api/dashboard";
import type { DashboardSummary } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { BlockerList } from "@/components/dashboard/blocker-list";
import { StatCard } from "@/components/dashboard/stat-card";

function DashboardSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true">
      <p className="sr-only" role="status">
        Loading dashboard
      </p>
      <div
        className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5"
        aria-hidden="true"
      >
        {Array.from({ length: 5 }).map((_, index) => (
          <Card
            key={index}
            className={cn(
              "flex h-32 animate-pulse flex-col justify-between p-4 sm:p-5",
              index === 4 && "col-span-2 md:col-span-1",
            )}
          >
            <div className="h-3 w-20 rounded bg-ink-100" />
            <div className="space-y-2">
              <div className="h-8 w-12 rounded bg-ink-100" />
              <div className="h-3 w-32 rounded bg-ink-100" />
            </div>
          </Card>
        ))}
      </div>
      <div className="space-y-3" aria-hidden="true">
        <div className="h-6 w-48 animate-pulse rounded bg-ink-100" />
        <div className="animate-pulse space-y-3 rounded-2xl border border-ink-100 bg-surface p-4 shadow-card">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4">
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
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-ink-950 sm:text-3xl">
            Dashboard
          </h1>
          <p className="text-sm text-ink-500">
            Who is blocking close right now.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={refresh}
          loading={loading}
        >
          Refresh
        </Button>
      </header>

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
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
              <StatCard
                label="Active clients"
                value={totals.active_clients}
                hint="Clients marked active in your firm."
                icon={<IconClients />}
              />
              <StatCard
                label="Open requests"
                value={totals.open_requests}
                hint="Sent or in progress with clients."
                icon={<IconRequests />}
              />
              <StatCard
                label="Overdue requests"
                value={totals.overdue_requests}
                hint={
                  totals.overdue_requests > 0
                    ? "Open requests past their due date."
                    : "No open requests are past due."
                }
                icon={<IconAlert />}
                tone={totals.overdue_requests > 0 ? "danger" : "default"}
              />
              <StatCard
                label="Waiting on clients"
                value={totals.pending_items}
                hint="Documents pending or needing changes."
                icon={<IconFile />}
              />
              <StatCard
                label="Awaiting your review"
                value={totals.awaiting_review_items}
                hint="Uploads ready for your review."
                icon={<IconSearch />}
                className="col-span-2 md:col-span-1"
              />
            </div>
          </section>

          <BlockerList blockers={summary.blockers} />
        </div>
      ) : null}
    </div>
  );
}
