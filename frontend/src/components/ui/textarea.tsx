"use client";

import { forwardRef } from "react";
import type { TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

const textareaStyles =
  "flex min-h-24 w-full resize-y rounded-md border border-ink-300 bg-surface px-3 py-2 text-sm leading-relaxed text-ink-900 shadow-none transition-colors duration-150 placeholder:text-ink-400 hover:border-ink-400 focus:border-brand-500 disabled:cursor-not-allowed disabled:bg-ink-50 disabled:text-ink-500 disabled:opacity-80 aria-[invalid=true]:border-danger aria-[invalid=true]:hover:border-danger aria-[invalid=true]:focus:border-danger";

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ className, invalid = false, rows = 4, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        rows={rows}
        aria-invalid={invalid || undefined}
        className={cn(textareaStyles, className)}
        {...props}
      />
    );
  },
);
