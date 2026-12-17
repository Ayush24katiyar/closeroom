import { cn } from "@/lib/utils";

export interface StageBarProps {
  approved: number;
  awaitingReview: number;
  withClient: number;
  label: string;
  size?: "sm" | "md";
  tone?: "light" | "dark";
  className?: string;
}

const sizeClasses: Record<"sm" | "md", string> = {
  sm: "h-1.5",
  md: "h-2.5",
};

const containerToneClasses: Record<"light" | "dark", string> = {
  light: "gap-px bg-ink-100",
  dark: "gap-1 bg-transparent",
};

const segmentToneClasses: Record<
  "light" | "dark",
  { approved: string; awaitingReview: string; withClient: string }
> = {
  light: {
    approved: "bg-brand-600",
    awaitingReview: "bg-accent-500",
    withClient: "bg-ink-300",
  },
  dark: {
    approved: "bg-brand-400",
    awaitingReview: "bg-accent-300",
    withClient: "bg-ink-600",
  },
};

export function StageBar({
  approved,
  awaitingReview,
  withClient,
  label,
  size = "sm",
  tone = "light",
  className,
}: StageBarProps) {
  const approvedCount = Math.max(0, approved);
  const reviewCount = Math.max(0, awaitingReview);
  const clientCount = Math.max(0, withClient);
  const total = approvedCount + reviewCount + clientCount;

  const segments = [
    { key: "approved", count: approvedCount },
    { key: "awaitingReview", count: reviewCount },
    { key: "withClient", count: clientCount },
  ] as const;

  const segmentColors = segmentToneClasses[tone];

  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        "flex w-full overflow-hidden rounded-full",
        sizeClasses[size],
        containerToneClasses[tone],
        className,
      )}
    >
      {total === 0 ? (
        <span
          className={cn(
            "h-full w-full rounded-full",
            tone === "light" ? "bg-ink-100" : "bg-ink-800",
          )}
        />
      ) : (
        segments.map((segment) =>
          segment.count > 0 ? (
            <span
              key={segment.key}
              className={cn("h-full rounded-full", segmentColors[segment.key])}
              style={{
                flexGrow: segment.count,
                flexBasis: 0,
                minWidth: 2,
              }}
            />
          ) : null,
        )
      )}
    </div>
  );
}
