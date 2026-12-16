import { cn } from "@/lib/utils";

export interface ProgressBarProps {
  value: number;
  label?: string;
  tone?: "brand" | "success" | "danger" | "ink";
  size?: "sm" | "md";
  className?: string;
}

const toneFill: Record<NonNullable<ProgressBarProps["tone"]>, string> = {
  brand: "bg-brand-600",
  success: "bg-success",
  danger: "bg-danger",
  ink: "bg-ink-800",
};

const sizeTrack: Record<NonNullable<ProgressBarProps["size"]>, string> = {
  sm: "h-1",
  md: "h-1.5",
};

export function ProgressBar({
  value,
  label,
  tone = "brand",
  size = "md",
  className,
}: ProgressBarProps) {
  const clamped = Math.min(
    100,
    Math.max(0, Number.isFinite(value) ? value : 0),
  );

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-label={label || undefined}
      className={cn(
        "w-full overflow-hidden rounded-full bg-ink-100",
        sizeTrack[size],
        className,
      )}
    >
      <div
        className={cn("h-full rounded-full", toneFill[tone])}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
