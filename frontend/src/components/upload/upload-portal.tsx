"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ApiError, errorMessage } from "@/lib/api/http";
import { getPublicUpload } from "@/lib/api/public";
import type { PublicUploadPage } from "@/lib/api/types";
import { formatDate, formatDateTime } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { IconAlert, IconClock, IconFile } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { UploadItemCard } from "@/components/upload/upload-item-card";
import { UploadStatePanel } from "@/components/upload/upload-state-panel";

type PortalStatus = "loading" | "loaded" | "invalid" | "expired" | "error";

export function UploadPortal() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";
  return <UploadPortalContent key={token} token={token} />;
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
    return (
      <main
        id="main-content"
        className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14"
      >
        <Card className="p-6 sm:p-8" aria-busy="true">
          <div className="flex flex-col items-center gap-4 py-10 text-center">
            <Spinner
              size="lg"
              label="Loading your document checklist"
              className="text-brand-600"
            />
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-ink-800">
                Loading your document checklist…
              </p>
              <p className="text-xs text-ink-500">
                This only takes a moment.
              </p>
            </div>
          </div>
        </Card>
      </main>
    );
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

  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12"
    >
      <div className="space-y-6">
        <Card className="overflow-hidden">
          <CardHeader className="gap-4 p-5 sm:p-7">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-[0.18em] text-brand-700 uppercase">
                {page.firm_name}
              </p>
              <h1 className="font-display text-2xl font-semibold tracking-tight text-ink-950 sm:text-3xl">
                {page.request_title}
              </h1>
              {page.period_label || page.due_date ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-500">
                  {page.period_label ? <span>{page.period_label}</span> : null}
                  {page.period_label && page.due_date ? (
                    <span aria-hidden="true" className="text-ink-300">
                      •
                    </span>
                  ) : null}
                  {page.due_date ? (
                    <span className="inline-flex items-center gap-1.5">
                      <IconClock className="h-4 w-4 text-ink-400" />
                      Due {formatDate(page.due_date)}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
            <p className="text-sm leading-relaxed text-ink-700">
              {`Hi ${page.client_name} — upload the documents below and your bookkeeper will review them. You'll be notified if anything else is needed.`}
            </p>
          </CardHeader>

          <CardContent className="space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-medium text-ink-800">
                  Your checklist progress
                </p>
                <p className="text-xs text-ink-500">
                  {approved} of {total} approved
                </p>
              </div>
              <div
                className="h-2 w-full overflow-hidden rounded-full bg-ink-100"
                role="progressbar"
                aria-label="Documents approved"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPct}
              >
                <div
                  className="h-full rounded-full bg-brand-600 transition-[width] duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <dl className="grid grid-cols-3 gap-2 text-center sm:gap-3">
                <div className="rounded-xl border border-ink-100 bg-paper px-2 py-2.5 sm:px-3">
                  <dt className="text-xs text-ink-500">Approved</dt>
                  <dd className="mt-0.5 text-lg font-semibold text-ink-950">
                    {approved}
                    <span className="text-sm font-normal text-ink-400">
                      {" "}
                      / {total}
                    </span>
                  </dd>
                </div>
                <div className="rounded-xl border border-ink-100 bg-paper px-2 py-2.5 sm:px-3">
                  <dt className="text-xs text-ink-500">Awaiting review</dt>
                  <dd className="mt-0.5 text-lg font-semibold text-ink-950">
                    {awaitingReview}
                  </dd>
                </div>
                <div className="rounded-xl border border-ink-100 bg-paper px-2 py-2.5 sm:px-3">
                  <dt className="text-xs text-ink-500">Remaining</dt>
                  <dd className="mt-0.5 text-lg font-semibold text-ink-950">
                    {remaining}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="border-t border-ink-100 pt-5">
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
              <p className="mt-4 text-xs leading-relaxed text-ink-500">
                This link expires on {formatDateTime(page.expires_at)}. Anyone
                with this link can view and upload documents for this request.
              </p>
            </div>
          </CardContent>
        </Card>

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
            className="rounded-2xl border border-dashed border-ink-200 bg-surface"
          />
        ) : (
          <div className="space-y-4">
            {page.items.map((item) => (
              <UploadItemCard
                key={item.id}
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
