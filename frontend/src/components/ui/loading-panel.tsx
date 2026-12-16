import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

export interface LoadingPanelProps {
  label?: string;
  className?: string;
}

export function LoadingPanel({
  label = "Loading…",
  className,
}: LoadingPanelProps) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-center justify-center gap-3 rounded-lg border border-ink-200 bg-surface px-6 py-14 text-sm text-ink-600",
        className,
      )}
    >
      <Spinner size="sm" className="text-brand-600" />
      <span>{label}</span>
    </div>
  );
}
