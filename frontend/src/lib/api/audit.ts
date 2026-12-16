import { apiFetch } from "@/lib/api/http";
import type { AuditList } from "@/lib/api/types";

export interface AuditListParams {
  entity_type?: string;
  entity_id?: string;
  limit?: number;
  offset?: number;
}

/** Fetch a page of the firm's audit log, newest first. */
export function listAuditLogs(
  params: AuditListParams = {},
  signal?: AbortSignal,
): Promise<AuditList> {
  return apiFetch<AuditList>("/audit", {
    query: {
      entity_type: params.entity_type,
      entity_id: params.entity_id,
      limit: params.limit,
      offset: params.offset,
    },
    signal,
  });
}
