"use client";

import { forwardRef } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Decorative icon rendered inside a soft brand circle. */
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Call-to-action (usually a Button or Link styled with buttonStyles). */
  action?: ReactNode;
}

export const EmptyState = forwardRef<HTMLDivElement, EmptyStateProps>(
  function EmptyState(
    { icon, title, description, action, className, ...props },
    ref,
  ) {
    return (
      <div
        ref={ref}
        className={cn(
          "flex flex-col items-center justify-center gap-3 rounded-2xl px-6 py-12 text-center",
          className,
        )}
        {...props}
      >
        {icon ? (
          <span
            className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600 [&>svg]:h-6 [&>svg]:w-6"
            aria-hidden="true"
          >
            {icon}
          </span>
        ) : null}
        <div className="max-w-sm space-y-1.5">
          <h3 className="text-base font-semibold text-ink-950">{title}</h3>
          {description ? (
            <p className="text-sm leading-relaxed text-ink-500">
              {description}
            </p>
          ) : null}
        </div>
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
    );
  },
);
