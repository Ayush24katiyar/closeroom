"use client";

import { useId, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { ApiError, errorMessage } from "@/lib/api/http";
import { uploadPublicFile } from "@/lib/api/public";
import type { PublicUploadItem, RequestItemStatus } from "@/lib/api/types";
import { formatBytes, formatDateTime } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import type { BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { IconCheck, IconFile } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const ACCEPT_ATTR = ".pdf,.png,.jpg,.jpeg,.webp,.csv,.xlsx,.docx,.txt";
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([
  "pdf",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "csv",
  "xlsx",
  "docx",
  "txt",
]);

const STATUS_META: Record<
  RequestItemStatus,
  { tone: BadgeTone; label: string }
> = {
  pending: { tone: "neutral", label: "Waiting for you" },
  uploaded: { tone: "info", label: "Uploaded — awaiting review" },
  approved: { tone: "success", label: "Approved" },
  changes_requested: { tone: "warning", label: "Changes requested" },
};

function extensionOf(filename: string): string {
  const dot = filename.lastIndexOf(".");
  if (dot < 0 || dot === filename.length - 1) return "";
  return filename.slice(dot + 1).toLowerCase();
}

interface ItemError {
  title: string;
  message: string;
}

export interface UploadItemCardProps {
  item: PublicUploadItem;
  canUpload: boolean;
  token: string;
  uploaderName: string;
  onUploaded: () => Promise<void> | void;
  onTokenGone: () => void;
}

export function UploadItemCard({
  item,
  canUpload,
  token,
  uploaderName,
  onUploaded,
  onTokenGone,
}: UploadItemCardProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<ItemError | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const status = STATUS_META[item.status] ?? STATUS_META.pending;
  const showForm = canUpload && item.status !== "approved";

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    const file = selectedFile ?? fileInputRef.current?.files?.[0] ?? null;
    if (!file) {
      setError({
        title: "Check your file",
        message: "Please choose a file to upload.",
      });
      return;
    }
    if (!ALLOWED_EXTENSIONS.has(extensionOf(file.name))) {
      setError({
        title: "Check your file",
        message:
          "This file type isn't supported. Choose a PDF, image, CSV, XLSX, DOCX or TXT file.",
      });
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError({
        title: "Check your file",
        message: "This file is larger than 20 MB. Please choose a smaller file.",
      });
      return;
    }

    setSubmitting(true);
    try {
      await uploadPublicFile(token, item.id, file, uploaderName);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      await onUploaded();
    } catch (err) {
      if (err instanceof ApiError && err.status === 410) {
        onTokenGone();
        return;
      }
      if (err instanceof ApiError && (err.status === 409 || err.status === 404)) {
        setError({
          title: "Upload not accepted",
          message: `${errorMessage(err)} Refresh the page to see the latest status.`,
        });
      } else {
        setError({ title: "Upload failed", message: errorMessage(err) });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base leading-snug font-semibold tracking-tight text-ink-950">
                {item.label}
              </h3>
              <Badge tone={item.required ? "brand" : "neutral"}>
                {item.required ? "Required" : "Optional"}
              </Badge>
            </div>
            {item.description ? (
              <p className="text-sm leading-relaxed text-ink-500">
                {item.description}
              </p>
            ) : null}
          </div>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {item.status === "changes_requested" && item.review_note ? (
          <Alert tone="warning" title="Your bookkeeper requested changes">
            {item.review_note}
          </Alert>
        ) : null}

        {item.uploads.length > 0 ? (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold tracking-wide text-ink-500 uppercase">
              Uploaded files
            </h4>
            <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100 bg-paper">
              {item.uploads.map((upload) => (
                <li
                  key={upload.id}
                  className="flex items-start gap-3 px-3.5 py-3"
                >
                  <IconFile className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink-900">
                      {upload.original_filename}
                    </p>
                    <p className="text-xs text-ink-500">
                      {formatBytes(upload.size_bytes)} ·{" "}
                      {formatDateTime(upload.created_at)}
                    </p>
                    {upload.uploader_name ? (
                      <p className="text-xs text-ink-500">
                        Uploaded by {upload.uploader_name}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {item.status === "approved" ? (
          <p className="flex items-start gap-2 text-sm leading-relaxed text-ink-600">
            <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            This document has been approved. No further action is needed.
          </p>
        ) : null}

        {showForm ? (
          <form
            className="space-y-3 rounded-xl border border-ink-100 bg-paper/60 p-4"
            onSubmit={handleSubmit}
            noValidate
          >
            <div className="space-y-1.5">
              <Label htmlFor={inputId}>Upload a file</Label>
              <Input
                ref={fileInputRef}
                id={inputId}
                type="file"
                accept={ACCEPT_ATTR}
                onChange={handleFileChange}
                disabled={submitting}
                aria-describedby={`${inputId}-hint`}
              />
              <p
                id={`${inputId}-hint`}
                className="text-xs leading-relaxed text-ink-500"
              >
                PDF, PNG, JPG, WEBP, CSV, XLSX, DOCX or TXT — up to 20 MB.
              </p>
            </div>

            {selectedFile ? (
              <p className="flex min-w-0 items-center gap-2 text-xs text-ink-600">
                <IconFile className="h-4 w-4 shrink-0 text-ink-400" />
                <span className="truncate font-medium">
                  {selectedFile.name}
                </span>
                <span className="shrink-0 text-ink-400">
                  · {formatBytes(selectedFile.size)}
                </span>
              </p>
            ) : null}

            {error ? (
              <Alert tone="danger" title={error.title}>
                {error.message}
              </Alert>
            ) : null}

            <Button
              type="submit"
              size="lg"
              loading={submitting}
              className="w-full sm:w-auto"
            >
              Upload document
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
