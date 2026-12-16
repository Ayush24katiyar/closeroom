"use client";

import { forwardRef } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Optional decorative glyph rendered small and muted above the title. */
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
          "flex flex-col items-center justify-center gap-2 px-4 py-8 text-center",
          className,
        )}
        {...props}
      >
        {icon ? (
          <span
            className="text-ink-400 [&>svg]:h-5 [&>svg]:w-5"
            aria-hidden="true"
          >
            {icon}
          </span>
        ) : null}
        <div className="max-w-sm space-y-1">
          <h3 className="text-base font-semibold text-ink-950">{title}</h3>
          {description ? (
            <p className="text-sm leading-relaxed text-ink-600">
              {description}
            </p>
          ) : null}
        </div>
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
    );
  },
);
