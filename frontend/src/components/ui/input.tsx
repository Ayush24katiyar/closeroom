"use client";

import { forwardRef } from "react";
import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

const inputStyles =
  "flex h-9 w-full rounded-md border border-ink-300 bg-surface px-3 py-1.5 text-sm text-ink-900 shadow-none transition-colors duration-150 placeholder:text-ink-400 hover:border-ink-400 focus:border-brand-500 disabled:cursor-not-allowed disabled:bg-ink-50 disabled:text-ink-500 disabled:opacity-80 aria-[invalid=true]:border-danger aria-[invalid=true]:hover:border-danger aria-[invalid=true]:focus:border-danger file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-1 file:text-sm file:font-medium file:text-brand-800";

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, invalid = false, type = "text", ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      type={type}
      aria-invalid={invalid || undefined}
      className={cn(inputStyles, className)}
      {...props}
    />
  );
});
