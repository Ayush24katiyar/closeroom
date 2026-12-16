"use client";

import { useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { StatusLabel } from "@/components/ui/status";
import { formatDateTime } from "@/lib/utils";

export interface MagicLinkPanelProps {
  url: string;
  expiresAt: string;
  onDismiss?: () => void;
}

export function MagicLinkPanel({
  url,
  expiresAt,
  onDismiss,
}: MagicLinkPanelProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  async function handleCopy() {
    setCopyError(null);
    try {
      if (!navigator.clipboard || !window.isSecureContext) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: select the read-only link field so the user can copy manually.
      const input = inputRef.current;
      if (input) {
        input.focus();
        input.select();
      }
      setCopyError(
        "Copying isn't available here. The link is selected — press Ctrl+C to copy it.",
      );
    }
  }

  return (
    <Alert tone="success" title="Magic link ready — send this to your client">
      <div className="mt-2 space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <textarea
            ref={inputRef}
            readOnly
            rows={2}
            value={url}
            aria-label="Magic link URL"
            spellCheck={false}
            onFocus={(event) => event.currentTarget.select()}
            className="block min-w-0 flex-1 resize-none rounded-md border border-ink-200 bg-paper px-3 py-2.5 font-mono text-[13px] leading-5 break-all text-ink-900 focus:border-brand-500 focus:outline-none"
          />
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handleCopy()}
            >
              {copied ? "Copied" : "Copy"}
            </Button>
            {copied ? (
              <StatusLabel tone="success" className="text-xs">
                Copied to clipboard
              </StatusLabel>
            ) : null}
            {onDismiss ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onDismiss}
                aria-label="Dismiss magic link"
              >
                Dismiss
              </Button>
            ) : null}
          </div>
        </div>
        {copyError ? (
          <p role="alert" className="text-xs font-medium text-danger">
            {copyError}
          </p>
        ) : null}
        <p className="text-xs leading-relaxed text-ink-600">
          Expires{" "}
          <span className="font-mono">{formatDateTime(expiresAt)}</span>.
          Re-sending creates a new link and invalidates the previous one. A copy
          is also queued in the email outbox.
        </p>
      </div>
    </Alert>
  );
}
