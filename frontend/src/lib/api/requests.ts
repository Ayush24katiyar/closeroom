import { apiFetch } from "@/lib/api/http";
import type {
  DocumentRequest,
  Reminder,
  RequestItemInput,
  RequestList,
  RequestStatus,
  SendRequestResponse,
} from "@/lib/api/types";

export interface ListRequestsParams {
  client_id?: string;
  status?: RequestStatus;
  limit?: number;
  offset?: number;
  signal?: AbortSignal;
}

export interface CreateRequestInput {
  client_id: string;
  template_id?: string | null;
  title: string;
  period_label?: string | null;
  due_date?: string | null;
  items?: RequestItemInput[] | null;
}

export interface UpdateRequestInput {
  title?: string;
  period_label?: string | null;
  due_date?: string | null;
}

export function listRequests(
  params: ListRequestsParams = {},
): Promise<RequestList> {
  return apiFetch<RequestList>("/requests", {
    query: {
      client_id: params.client_id,
      status: params.status,
      limit: params.limit,
      offset: params.offset,
    },
    signal: params.signal,
  });
}

export function getRequest(id: string): Promise<DocumentRequest> {
  return apiFetch<DocumentRequest>(`/requests/${encodeURIComponent(id)}`);
}

export function createRequest(
  input: CreateRequestInput,
): Promise<DocumentRequest> {
  return apiFetch<DocumentRequest>("/requests", {
    method: "POST",
    body: input,
  });
}

export function updateRequest(
  id: string,
  input: UpdateRequestInput,
): Promise<DocumentRequest> {
  return apiFetch<DocumentRequest>(`/requests/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: input,
  });
}

export function deleteRequest(id: string): Promise<void> {
  return apiFetch<void>(`/requests/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function sendRequest(id: string): Promise<SendRequestResponse> {
  return apiFetch<SendRequestResponse>(
    `/requests/${encodeURIComponent(id)}/send`,
    { method: "POST" },
  );
}

export function approveRequestItem(
  requestId: string,
  itemId: string,
): Promise<DocumentRequest> {
  return apiFetch<DocumentRequest>(
    `/requests/${encodeURIComponent(requestId)}/items/${encodeURIComponent(itemId)}/approve`,
    { method: "POST" },
  );
}

export function requestItemChanges(
  requestId: string,
  itemId: string,
  note?: string | null,
): Promise<DocumentRequest> {
  return apiFetch<DocumentRequest>(
    `/requests/${encodeURIComponent(requestId)}/items/${encodeURIComponent(itemId)}/request-changes`,
    { method: "POST", body: { note: note ?? null } },
  );
}

export function sendRequestReminder(requestId: string): Promise<Reminder> {
  return apiFetch<Reminder>(
    `/requests/${encodeURIComponent(requestId)}/reminders`,
    { method: "POST" },
  );
}

export function listRequestReminders(
  requestId: string,
): Promise<Reminder[]> {
  return apiFetch<Reminder[]>(
    `/requests/${encodeURIComponent(requestId)}/reminders`,
  );
}
