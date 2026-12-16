"use client";

import { forwardRef } from "react";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type SpinnerSize = "xs" | "sm" | "md" | "lg";

export interface SpinnerProps extends HTMLAttributes<HTMLSpanElement> {
  size?: SpinnerSize;
  /** When set, exposes a visually hidden status label instead of aria-hidden. */
  label?: string;
}

const sizeClasses: Record<SpinnerSize, string> = {
  xs: "h-3 w-3",
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-8 w-8",
};

export const Spinner = forwardRef<HTMLSpanElement, SpinnerProps>(
  function Spinner({ size = "md", label, className, ...props }, ref) {
    const glyph = (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        focusable="false"
        className={cn("shrink-0 animate-spin", sizeClasses[size])}
      >
        <circle
          cx="12"
          cy="12"
          r="9.5"
          stroke="currentColor"
          strokeWidth="2.5"
          className="opacity-25"
        />
        <path
          d="M21.5 12A9.5 9.5 0 0 0 12 2.5"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );

    if (!label) {
      return (
        <span
          ref={ref}
          className={cn(
            "inline-flex items-center justify-center text-current",
            className,
          )}
          {...props}
          aria-hidden="true"
        >
          {glyph}
        </span>
      );
    }

    return (
      <span
        ref={ref}
        role="status"
        className={cn("inline-flex items-center gap-2 text-current", className)}
        {...props}
      >
        {glyph}
        <span className="sr-only">{label}</span>
      </span>
    );
  },
);
