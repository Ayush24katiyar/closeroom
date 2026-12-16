"use client";

import { useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  const inputRef = useRef<HTMLInputElement>(null);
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
      // Fallback: select the read-only input so the user can copy manually.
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
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            ref={inputRef}
            readOnly
            value={url}
            aria-label="Magic link URL"
            onFocus={(event) => event.currentTarget.select()}
            className="bg-surface font-mono text-xs"
          />
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => void handleCopy()}
              className="w-full sm:w-auto"
            >
              {copied ? "Copied" : "Copy"}
            </Button>
            {onDismiss ? (
              <Button
                type="button"
                variant="ghost"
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
          Expires {formatDateTime(expiresAt)}. Re-sending creates a new link and
          invalidates the previous one. A copy is also queued in the email
          outbox.
        </p>
      </div>
    </Alert>
  );
}
