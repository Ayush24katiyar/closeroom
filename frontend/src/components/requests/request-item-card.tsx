"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  IconDownload,
  IconFile,
  IconTrash,
} from "@/components/ui/icons";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ItemStatusBadge } from "@/components/requests/item-status-badge";
import { ApiError, errorMessage } from "@/lib/api/http";
import {
  approveRequestItem,
  requestItemChanges,
} from "@/lib/api/requests";
import { deleteUpload, uploadDownloadUrl } from "@/lib/api/uploads";
import type { RequestItem, RequestStatus } from "@/lib/api/types";
import { formatBytes, formatDateTime } from "@/lib/utils";

export interface RequestItemCardProps {
  requestId: string;
  item: RequestItem;
  requestStatus: RequestStatus;
  index: number;
  onChanged: () => Promise<void> | void;
}

export function RequestItemCard({
  requestId,
  item,
  requestStatus,
  index,
  onChanged,
}: RequestItemCardProps) {
  const router = useRouter();
  const noteId = useId();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState("");

  const canReview =
    requestStatus !== "draft" && requestStatus !== "cancelled";
  const canDeleteUpload =
    (requestStatus === "sent" || requestStatus === "in_progress") &&
    item.status !== "approved";

  function handleError(err: unknown) {
    if (err instanceof ApiError && err.status === 401) {
      router.replace("/login");
      return;
    }
    setError(errorMessage(err));
  }

  async function handleApprove() {
    setError(null);
    setBusy("approve");
    try {
      await approveRequestItem(requestId, item.id);
      await onChanged();
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(null);
    }
  }

  async function handleRequestChanges() {
    setError(null);
    setBusy("changes");
    try {
      const trimmed = note.trim();
      await requestItemChanges(requestId, item.id, trimmed ? trimmed : null);
      setNote("");
      setNoteOpen(false);
      await onChanged();
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(null);
    }
  }

  async function handleDeleteUpload(uploadId: string, filename: string) {
    if (!window.confirm(`Delete "${filename}"? This cannot be undone.`)) {
      return;
    }
    setError(null);
    setBusy(`delete:${uploadId}`);
    try {
      await deleteUpload(uploadId);
      await onChanged();
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(null);
    }
  }

  function toggleNote() {
    if (noteOpen) {
      setNote("");
    }
    setNoteOpen((open) => !open);
  }

  return (
    <Card>
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink-100 text-xs font-semibold text-ink-700"
            >
              {index + 1}
            </span>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-ink-950">
                  {item.label}
                </h3>
                {item.required ? <Badge tone="neutral">Required</Badge> : null}
              </div>
              {item.description ? (
                <p className="text-sm leading-relaxed text-ink-600">
                  {item.description}
                </p>
              ) : null}
            </div>
          </div>
          <ItemStatusBadge status={item.status} className="self-start" />
        </div>

        {item.review_note ? (
          <p className="rounded-lg border border-warning/25 bg-warning-soft px-3 py-2 text-sm leading-relaxed text-warning">
            <span className="font-semibold">Changes requested:</span>{" "}
            {item.review_note}
          </p>
        ) : null}

        <div className="space-y-2">
          <h4 className="text-xs font-semibold tracking-wide text-ink-500 uppercase">
            Uploads
          </h4>
          {item.uploads.length === 0 ? (
            <p className="text-sm text-ink-500">No files uploaded yet.</p>
          ) : (
            <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100 bg-paper/60">
              {item.uploads.map((upload) => (
                <li
                  key={upload.id}
                  className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <IconFile className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-900">
                        {upload.original_filename}
                      </p>
                      <p className="text-xs text-ink-500">
                        {formatBytes(upload.size_bytes)}
                        {upload.uploader_name
                          ? ` · ${upload.uploader_name}`
                          : ""}{" "}
                        · {formatDateTime(upload.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:pl-3">
                    <a
                      href={uploadDownloadUrl(upload.id)}
                      download={upload.original_filename}
                      className={buttonStyles({
                        variant: "outline",
                        size: "sm",
                      })}
                    >
                      <IconDownload className="h-4 w-4" />
                      Download
                    </a>
                    {canDeleteUpload ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          void handleDeleteUpload(
                            upload.id,
                            upload.original_filename,
                          )
                        }
                        loading={busy === `delete:${upload.id}`}
                        disabled={busy !== null}
                        aria-label={`Delete upload ${upload.original_filename}`}
                        className="text-danger hover:bg-danger-soft hover:text-danger"
                      >
                        <IconTrash className="h-4 w-4" />
                        Delete
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {item.status === "pending" ||
        item.status === "changes_requested" ? (
          <p className="text-sm text-ink-500">Waiting on client</p>
        ) : null}

        {canReview &&
        (item.status === "uploaded" || item.status === "approved") ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {item.status === "uploaded" ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleApprove()}
                  loading={busy === "approve"}
                  disabled={busy !== null}
                >
                  Approve
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={toggleNote}
                disabled={busy !== null}
                aria-expanded={noteOpen}
              >
                Request changes
              </Button>
            </div>
            {noteOpen ? (
              <div className="space-y-2 rounded-xl border border-ink-100 bg-ink-50/60 p-3">
                <Label htmlFor={noteId}>
                  Note for the client (optional)
                </Label>
                <Textarea
                  id={noteId}
                  rows={2}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Explain what needs to be changed or re-uploaded."
                  disabled={busy !== null}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleRequestChanges()}
                    loading={busy === "changes"}
                    disabled={busy !== null}
                  >
                    Send request
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={toggleNote}
                    disabled={busy !== null}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <Alert tone="danger" className="py-2">
            {error}
          </Alert>
        ) : null}
      </div>
    </Card>
  );
}
