import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface DescriptionItem {
  label: string;
  value: ReactNode;
  mono?: boolean;
  className?: string;
}

export interface DescriptionListProps {
  items: DescriptionItem[];
  columns?: 2 | 3 | 4;
  className?: string;
}

const columnClass: Record<2 | 3 | 4, string> = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

export function DescriptionList({
  items,
  columns = 4,
  className,
}: DescriptionListProps) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 gap-x-6 gap-y-4",
        columnClass[columns],
        className,
      )}
    >
      {items.map((item, index) => (
        <div
          key={`${item.label}-${index}`}
          className={cn("min-w-0", item.className)}
        >
          <dt className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
            {item.label}
          </dt>
          <dd
            className={cn(
              "mt-1 text-sm leading-5 break-words text-ink-900",
              item.mono && "font-mono text-[13px]",
            )}
          >
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
