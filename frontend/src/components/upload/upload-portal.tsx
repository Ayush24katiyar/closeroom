"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, errorMessage } from "@/lib/api/http";
import { getPublicUpload } from "@/lib/api/public";
import type { PublicUploadPage } from "@/lib/api/types";
import { formatDate, formatDateTime } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { IconAlert, IconClock, IconFile } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { ProgressBar } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { StatusLabel } from "@/components/ui/status";
import { UploadItemCard } from "@/components/upload/upload-item-card";
import { UploadStatePanel } from "@/components/upload/upload-state-panel";

type PortalStatus = "loading" | "loaded" | "invalid" | "expired" | "error";

/** Whole days past due, based on the current UTC calendar date. */
function daysOverdue(dueDate: string | null): number {
  if (!dueDate) return 0;
  const today = new Date().toISOString().slice(0, 10);
  if (dueDate >= today) return 0;
  const dueMs = Date.parse(`${dueDate}T00:00:00Z`);
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  if (Number.isNaN(dueMs)) return 0;
  return Math.max(0, Math.round((todayMs - dueMs) / 86400000));
}

function readTokenFromHash(): string {
  if (typeof window === "undefined") return "";
  return window.location.hash.replace(/^#/, "").trim();
}

export function UploadPortal() {
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const syncToken = () => setToken(readTokenFromHash());
    syncToken();
    window.addEventListener("hashchange", syncToken);
    return () => window.removeEventListener("hashchange", syncToken);
  }, []);

  if (token === null) {
    return <PortalLoadingPanel />;
  }
  return <UploadPortalContent key={token} token={token} />;
}

function PortalLoadingPanel() {
  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14"
    >
      <div
        aria-busy="true"
        className="flex flex-col items-center gap-3 rounded-lg border border-ink-200 bg-surface px-6 py-14 text-center"
      >
        <Spinner
          size="md"
          label="Loading your document checklist"
          className="text-brand-600"
        />
        <div className="space-y-1">
          <p className="text-sm font-medium text-ink-800">
            Loading your document checklist…
          </p>
          <p className="text-xs text-ink-500">This only takes a moment.</p>
        </div>
      </div>
    </main>
  );
}

function UploadPortalContent({ token }: { token: string }) {
  const [status, setStatus] = useState<PortalStatus>("loading");
  const [page, setPage] = useState<PublicUploadPage | null>(null);
  const [errorText, setErrorText] = useState("");
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [uploaderName, setUploaderName] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function load() {
      try {
        const data = await getPublicUpload(token);
        if (cancelled) return;
        setPage(data);
        setStatus("loaded");
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setStatus("invalid");
        } else if (err instanceof ApiError && err.status === 410) {
          setStatus("expired");
        } else {
          setErrorText(errorMessage(err));
          setStatus("error");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleRetry = useCallback(async () => {
    if (!token) return;
    setStatus("loading");
    setErrorText("");
    setRefreshError(null);
    try {
      const data = await getPublicUpload(token);
      setPage(data);
      setStatus("loaded");
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setStatus("invalid");
      } else if (err instanceof ApiError && err.status === 410) {
        setStatus("expired");
      } else {
        setErrorText(errorMessage(err));
        setStatus("error");
      }
    }
  }, [token]);

  const refreshPage = useCallback(async () => {
    if (!token) return;
    setRefreshError(null);
    try {
      const data = await getPublicUpload(token);
      setPage(data);
      setStatus("loaded");
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setShowSuccess(false);
        setStatus("invalid");
      } else if (err instanceof ApiError && err.status === 410) {
        setShowSuccess(false);
        setStatus("expired");
      } else {
        setRefreshError(errorMessage(err));
      }
    }
  }, [token]);

  const handleUploaded = useCallback(async () => {
    setShowSuccess(true);
    await refreshPage();
  }, [refreshPage]);

  const handleTokenGone = useCallback(() => {
    setShowSuccess(false);
    setStatus("expired");
  }, []);

  if (!token) {
    return (
      <UploadStatePanel
        icon={<IconAlert />}
        heading="This link isn't valid"
        message="We couldn't find this upload link. Check that you copied the whole link from your bookkeeper's email, or ask them to send a new one."
        homeLink
      />
    );
  }

  if (status === "loading") {
    return <PortalLoadingPanel />;
  }

  if (status === "invalid") {
    return (
      <UploadStatePanel
        icon={<IconAlert />}
        heading="This link isn't valid"
        message="We couldn't find this upload link. Check that you copied the whole link from your bookkeeper's email, or ask them to send a new one."
        homeLink
      />
    );
  }

  if (status === "expired") {
    return (
      <UploadStatePanel
        icon={<IconClock />}
        heading="This link has expired"
        message="This upload link has expired or has been replaced. Ask your bookkeeper to send a new link."
        homeLink
      />
    );
  }

  if (status === "error" || !page) {
    return (
      <UploadStatePanel
        icon={<IconAlert />}
        heading="Something went wrong"
        message={errorText || "We couldn't load your document checklist. Please try again."}
        action={
          <Button variant="primary" size="md" onClick={() => void handleRetry()}>
            Retry
          </Button>
        }
        homeLink
      />
    );
  }

  const total = page.items.length;
  const approved = page.items.filter((item) => item.status === "approved").length;
  const awaitingReview = page.items.filter(
    (item) => item.status === "uploaded",
  ).length;
  const remaining = page.items.filter(
    (item) => item.status === "pending" || item.status === "changes_requested",
  ).length;
  const progressPct = total === 0 ? 0 : Math.round((approved / total) * 100);
  const overdue =
    page.request_status === "sent" || page.request_status === "in_progress"
      ? daysOverdue(page.due_date)
      : 0;

  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6"
    >
      <div className="space-y-8">
        <header className="space-y-3">
          <p className="font-mono text-xs text-ink-500">{page.firm_name}</p>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight text-ink-950 sm:text-3xl">
              {page.request_title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-ink-600">
              <span className="font-medium text-ink-800">
                {page.client_name}
              </span>
              {page.period_label ? (
                <>
                  <span aria-hidden="true" className="text-ink-300">
                    ·
                  </span>
                  <span>{page.period_label}</span>
                </>
              ) : null}
              {page.due_date ? (
                <>
                  <span aria-hidden="true" className="text-ink-300">
                    ·
                  </span>
                  <span className="tabular-nums">
                    Due {formatDate(page.due_date)}
                  </span>
                </>
              ) : null}
              {overdue > 0 ? (
                <StatusLabel tone="danger">Overdue by {overdue}d</StatusLabel>
              ) : null}
            </div>
          </div>
          <p className="text-sm leading-relaxed text-ink-700">
            {`Hi ${page.client_name} — upload the documents below and your bookkeeper will review them. You'll be notified if anything else is needed.`}
          </p>
        </header>

        <section className="space-y-4 rounded-lg border border-ink-200 bg-surface p-4 sm:p-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-medium text-ink-900">
                Your checklist progress
              </p>
              <p className="flex items-baseline gap-3 text-xs text-ink-500 tabular-nums">
                <span>
                  {approved} of {total} approved
                </span>
                <span className="font-mono text-sm font-medium text-ink-950">
                  {progressPct}%
                </span>
              </p>
            </div>
            <ProgressBar value={progressPct} label="Documents approved" />
          </div>

          <dl className="grid grid-cols-3 divide-x divide-ink-100 border-t border-ink-100 pt-4">
            <div className="px-3 first:pl-0">
              <dt className="text-xs text-ink-500">Approved</dt>
              <dd className="mt-0.5 font-mono text-base font-medium text-ink-950 tabular-nums">
                {approved}
                <span className="text-xs font-normal text-ink-400">
                  {" "}
                  / {total}
                </span>
              </dd>
            </div>
            <div className="px-3">
              <dt className="text-xs text-ink-500">Awaiting review</dt>
              <dd className="mt-0.5 font-mono text-base font-medium text-ink-950 tabular-nums">
                {awaitingReview}
              </dd>
            </div>
            <div className="px-3">
              <dt className="text-xs text-ink-500">Remaining</dt>
              <dd className="mt-0.5 font-mono text-base font-medium text-ink-950 tabular-nums">
                {remaining}
              </dd>
            </div>
          </dl>

          <div className="space-y-3 border-t border-ink-100 pt-4">
            <Field
              label="Your name (optional)"
              hint="We'll attach this to the files you upload so your bookkeeper knows who sent them."
              className="sm:max-w-sm"
            >
              <Input
                name="uploaderName"
                value={uploaderName}
                onChange={(event) => setUploaderName(event.target.value)}
                placeholder="e.g. Jane Doe"
                autoComplete="name"
                maxLength={200}
              />
            </Field>
            <p className="text-xs leading-relaxed text-ink-500">
              This link expires on{" "}
              <span className="font-mono tabular-nums">
                {formatDateTime(page.expires_at)}
              </span>
              . Anyone with this link can view and upload documents for this
              request.
            </p>
          </div>
        </section>

        {!page.can_upload ? (
          page.request_status === "complete" ? (
            <Alert tone="success" title="All done">
              All done — everything has been approved.
            </Alert>
          ) : (
            <Alert tone="info" title="Uploads closed">
              This document request is no longer accepting uploads.
            </Alert>
          )
        ) : null}

        {showSuccess ? (
          <Alert tone="success" title="Uploaded — thank you!">
            Your file has been sent to {page.firm_name} for review.
          </Alert>
        ) : null}

        {refreshError ? (
          <Alert tone="danger" title="We couldn't refresh your checklist">
            <div className="space-y-2">
              <p>{refreshError}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refreshPage()}
              >
                Try again
              </Button>
            </div>
          </Alert>
        ) : null}

        {page.items.length === 0 ? (
          <EmptyState
            icon={<IconFile />}
            title="No documents requested"
            description="Your bookkeeper hasn't added any documents to this checklist yet."
            className="rounded-lg border border-dashed border-ink-200 bg-surface"
          />
        ) : (
          <div className="divide-y divide-ink-100 rounded-lg border border-ink-200 bg-surface">
            {page.items.map((item, index) => (
              <UploadItemCard
                key={item.id}
                index={index}
                item={item}
                canUpload={page.can_upload}
                token={token}
                uploaderName={uploaderName}
                onUploaded={handleUploaded}
                onTokenGone={handleTokenGone}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
