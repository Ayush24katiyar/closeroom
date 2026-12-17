"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles } from "@/components/ui/button";
import { IconPlus } from "@/components/ui/icons";
import { useAppSession } from "@/components/app/app-session";
import { ApiError, errorMessage } from "@/lib/api/http";
import { getDashboardSummary } from "@/lib/api/dashboard";
import { listRequests } from "@/lib/api/requests";
import { listAuditLogs } from "@/lib/api/audit";
import type {
  AuditLog,
  DashboardSummary,
  DocumentRequest,
} from "@/lib/api/types";
import {
  buildHeadline,
  buildSummaryLine,
  getActivityItems,
  getDrafts,
} from "@/lib/dashboard/derive";
import { IconRefresh } from "@/components/dashboard/icons";
import { ClosePulse } from "@/components/dashboard/close-pulse";
import { BlockerList } from "@/components/dashboard/blocker-list";
import { ReviewQueue } from "@/components/dashboard/review-queue";
import { DraftList } from "@/components/dashboard/draft-list";
import { ActivityFeed } from "@/components/dashboard/activity-feed";

function DashboardSkeleton() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">
        Loading dashboard
      </p>
      <div className="animate-pulse space-y-6" aria-hidden="true">
        <div className="h-[13.5rem] rounded-xl border border-ink-200 bg-surface" />

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_18rem] xl:items-start">
          <div className="min-w-0 space-y-4">
            <div className="space-y-1.5">
              <div className="h-5 w-48 rounded bg-ink-100" />
              <div className="h-3.5 w-72 max-w-full rounded bg-ink-100" />
            </div>
            <div className="overflow-hidden rounded-xl border border-ink-200 bg-surface">
              <div className="border-b border-ink-100 px-4 py-4 sm:px-5">
                <div className="h-4 w-40 rounded bg-ink-100" />
              </div>
              <div className="divide-y divide-ink-100">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex flex-col gap-4 px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:gap-5"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div className="hidden h-9 w-9 shrink-0 rounded-lg bg-ink-100 sm:block" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="h-4 w-32 rounded bg-ink-100" />
                        <div className="h-3 w-44 max-w-full rounded bg-ink-100" />
                        <div className="h-3 w-24 rounded bg-ink-100" />
                      </div>
                    </div>
                    <div className="w-full space-y-2 lg:w-40 xl:w-44">
                      <div className="h-3 w-full rounded bg-ink-100" />
                      <div className="h-1.5 w-full rounded-full bg-ink-100" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-1">
            <div className="h-52 rounded-xl border border-ink-200 bg-surface" />
            <div className="h-64 rounded-xl border border-ink-200 bg-surface" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function DashboardView() {
  const router = useRouter();
  const session = useAppSession();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [requests, setRequests] = useState<DocumentRequest[] | null>(null);
  const [activityLogs, setActivityLogs] = useState<AuditLog[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const load = async () => {
      setLoading(true);
      setError(null);
      setAuditError(null);

      const [summaryResult, requestsResult, auditResult] =
        await Promise.allSettled([
          getDashboardSummary(controller.signal),
          listRequests({ limit: 50, signal: controller.signal }),
          listAuditLogs({ limit: 6 }, controller.signal),
        ]);

      if (!active || controller.signal.aborted) return;

      for (const result of [summaryResult, requestsResult, auditResult]) {
        if (
          result.status === "rejected" &&
          result.reason instanceof ApiError &&
          result.reason.status === 401
        ) {
          router.replace("/login");
          return;
        }
      }

      if (summaryResult.status === "fulfilled") {
        setSummary(summaryResult.value);
      } else {
        setError(errorMessage(summaryResult.reason));
      }

      if (requestsResult.status === "fulfilled") {
        setRequests(requestsResult.value.items);
      }

      if (auditResult.status === "fulfilled") {
        setActivityLogs(auditResult.value.items);
      } else {
        setAuditError(errorMessage(auditResult.reason));
      }

      setLoading(false);
    };

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadKey, router]);

  const refresh = () => setReloadKey((key) => key + 1);

  const totals = summary?.totals;
  const showSkeleton = loading && !summary;
  const drafts = requests ? getDrafts(requests) : [];
  const activityItems = activityLogs
    ? getActivityItems(activityLogs, requests ?? [], 5)
    : [];
  const dateLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());

  return (
    <div className="space-y-6 sm:space-y-7">
      <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[11px] text-ink-500">
            {session ? (
              <>
                {session.firm.name}
                <span aria-hidden="true" className="px-1">
                  ·
                </span>
              </>
            ) : null}
            <span suppressHydrationWarning>{dateLabel}</span>
          </p>
          <h1 className="mt-2 text-[1.75rem] leading-[1.1] font-semibold tracking-[-0.03em] text-ink-950 sm:text-[2rem]">
            {summary && totals
              ? buildHeadline(summary.blockers)
              : "Dashboard"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-600">
            {summary && totals
              ? buildSummaryLine(totals)
              : loading
                ? "Loading today's close picture."
                : "Today's close picture couldn't be loaded."}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="md"
            onClick={refresh}
            loading={loading}
          >
            {loading ? null : <IconRefresh className="h-4 w-4" />}
            Refresh
          </Button>
          <Link
            href="/requests/new"
            className={buttonStyles({ variant: "primary", size: "md" })}
          >
            <IconPlus className="h-4 w-4" />
            New request
          </Link>
        </div>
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
        <div className="space-y-6" aria-busy={loading || undefined}>
          <ClosePulse totals={totals} blockers={summary.blockers} />
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_18rem] xl:items-start">
            <div className="min-w-0 space-y-6">
              <BlockerList blockers={summary.blockers} />
              <DraftList drafts={drafts} />
            </div>
            <aside
              aria-label="Close desk"
              className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-1"
            >
              <ReviewQueue blockers={summary.blockers} />
              <ActivityFeed items={activityItems} error={auditError} />
            </aside>
          </div>
        </div>
      ) : null}
    </div>
  );
}
