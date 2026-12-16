import { apiFetch } from "@/lib/api/http";
import type { DashboardSummary } from "@/lib/api/types";

/** Fetch the firm's close dashboard summary (totals + blockers). */
export function getDashboardSummary(signal?: AbortSignal): Promise<DashboardSummary> {
  return apiFetch<DashboardSummary>("/dashboard/summary", { signal });
}
