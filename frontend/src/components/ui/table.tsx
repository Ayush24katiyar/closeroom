"use client";

import { forwardRef } from "react";
import type {
  HTMLAttributes,
  TableHTMLAttributes,
  TdHTMLAttributes,
  ThHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

/** Horizontal scroll wrapper for wide tables on small screens. */
export const TableContainer = forwardRef<
  HTMLDivElement,
  HTMLAttributes<HTMLDivElement>
>(function TableContainer({ className, ...props }, ref) {
  return (
    <div
      ref={ref}
      className={cn(
        "w-full overflow-x-auto overscroll-x-contain rounded-lg border border-ink-200 bg-surface",
        className,
      )}
      {...props}
    />
  );
});

export const Table = forwardRef<
  HTMLTableElement,
  TableHTMLAttributes<HTMLTableElement>
>(function Table({ className, ...props }, ref) {
  return (
    <table
      ref={ref}
      className={cn(
        "w-full caption-bottom border-collapse text-left text-sm",
        className,
      )}
      {...props}
    />
  );
});

export const THead = forwardRef<
  HTMLTableSectionElement,
  HTMLAttributes<HTMLTableSectionElement>
>(function THead({ className, ...props }, ref) {
  return (
    <thead
      ref={ref}
      className={cn("border-b border-ink-200 text-ink-600", className)}
      {...props}
    />
  );
});

export const TBody = forwardRef<
  HTMLTableSectionElement,
  HTMLAttributes<HTMLTableSectionElement>
>(function TBody({ className, ...props }, ref) {
  return (
    <tbody
      ref={ref}
      className={cn(
        "divide-y divide-ink-100 [&>tr]:transition-colors [&>tr:hover]:bg-ink-50/60",
        className,
      )}
      {...props}
    />
  );
});

export const TR = forwardRef<
  HTMLTableRowElement,
  HTMLAttributes<HTMLTableRowElement>
>(function TR({ className, ...props }, ref) {
  return <tr ref={ref} className={cn(className)} {...props} />;
});

export const TH = forwardRef<
  HTMLTableCellElement,
  ThHTMLAttributes<HTMLTableCellElement>
>(function TH({ className, scope = "col", ...props }, ref) {
  return (
    <th
      ref={ref}
      scope={scope}
      className={cn(
        "bg-ink-50/70 px-4 py-2.5 text-left align-middle text-xs font-medium whitespace-nowrap text-ink-600",
        className,
      )}
      {...props}
    />
  );
});

export const TD = forwardRef<
  HTMLTableCellElement,
  TdHTMLAttributes<HTMLTableCellElement>
>(function TD({ className, ...props }, ref) {
  return (
    <td
      ref={ref}
      className={cn(
        "px-4 py-2.5 align-middle text-sm text-ink-800",
        className,
      )}
      {...props}
    />
  );
});
