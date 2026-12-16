"use client";

import { forwardRef } from "react";
import type { SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

const selectStyles =
  "h-9 w-full appearance-none rounded-md border border-ink-300 bg-surface py-1.5 pr-9 pl-3 text-sm text-ink-900 shadow-none transition-colors duration-150 hover:border-ink-400 focus:border-brand-500 disabled:cursor-not-allowed disabled:bg-ink-50 disabled:text-ink-500 disabled:opacity-80 aria-[invalid=true]:border-danger aria-[invalid=true]:hover:border-danger aria-[invalid=true]:focus:border-danger";

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select({ className, invalid = false, children, ...props }, ref) {
    return (
      <span className="relative inline-flex w-full">
        <select
          ref={ref}
          aria-invalid={invalid || undefined}
          className={cn(selectStyles, className)}
          {...props}
        >
          {children}
        </select>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          focusable="false"
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-500"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </span>
    );
  },
);
