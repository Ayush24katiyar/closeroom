import { auditActionLabel } from "@/lib/audit/action-labels";
import type {
  AuditActorType,
  AuditLog,
  CloseBlockerItem,
  DashboardTotals,
  DocumentRequest,
} from "@/lib/api/types";
import { titleCaseStatus } from "@/lib/utils";

export type BlockerFilter = "all" | "overdue" | "waiting";

export interface DocumentStageTotals {
  approved: number;
  awaitingReview: number;
  withClient: number;
  total: number;
  approvedPct: number;
}

export function getDocumentStageTotals(
  blockers: CloseBlockerItem[],
): DocumentStageTotals {
  let approved = 0;
  let awaitingReview = 0;
  let withClient = 0;

  for (const blocker of blockers) {
    approved += Math.max(0, blocker.approved_items);
    awaitingReview += Math.max(0, blocker.uploaded_items);
    withClient += Math.max(0, blocker.pending_items);
  }

  // Use the sum of stages, not total_items, so stacked bar widths add up to 100%.
  const total = approved + awaitingReview + withClient;
  const approvedPct = total > 0 ? Math.round((approved / total) * 100) : 0;

  return { approved, awaitingReview, withClient, total, approvedPct };
}

export function filterBlockers(
  blockers: CloseBlockerItem[],
  filter: BlockerFilter,
): CloseBlockerItem[] {
  if (filter === "overdue") {
    return blockers.filter((blocker) => blocker.days_overdue > 0);
  }
  if (filter === "waiting") {
    return blockers.filter((blocker) => blocker.pending_items > 0);
  }
  return blockers;
}

function compareDueDateAsc(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : 1;
}

export function getReviewQueue(
  blockers: CloseBlockerItem[],
): CloseBlockerItem[] {
  return blockers
    .filter((blocker) => blocker.uploaded_items > 0)
    .sort((a, b) => {
      if (a.uploaded_items !== b.uploaded_items) {
        return b.uploaded_items - a.uploaded_items;
      }
      if (a.days_overdue !== b.days_overdue) {
        return b.days_overdue - a.days_overdue;
      }
      const due = compareDueDateAsc(a.due_date, b.due_date);
      if (due !== 0) return due;
      return a.client_name.localeCompare(b.client_name);
    });
}

export function getDrafts(requests: DocumentRequest[]): DocumentRequest[] {
  return requests
    .filter((request) => request.status === "draft")
    .sort((a, b) => {
      const due = compareDueDateAsc(a.due_date, b.due_date);
      if (due !== 0) return due;
      if (a.created_at === b.created_at) return 0;
      return a.created_at < b.created_at ? -1 : 1;
    });
}

export function getMaxDaysOverdue(blockers: CloseBlockerItem[]): number {
  let max = 0;
  for (const blocker of blockers) {
    if (blocker.days_overdue > max) max = blocker.days_overdue;
  }
  return max;
}

export function buildHeadline(blockers: CloseBlockerItem[]): string {
  return blockers.length > 0
    ? "Who's blocking close."
    : "Nothing's blocking close.";
}

function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

function isAre(count: number): string {
  return count === 1 ? "is" : "are";
}

export function buildSummaryLine(totals: DashboardTotals): string {
  const { active_clients, open_requests, overdue_requests } = totals;
  const review = totals.awaiting_review_items;

  if (open_requests === 0) {
    return active_clients > 0
      ? `No open requests across ${active_clients} active ${pluralize(active_clients, "client", "clients")}.`
      : "No open requests yet.";
  }

  const base = `${open_requests} open ${pluralize(open_requests, "request", "requests")} across ${active_clients} active ${pluralize(active_clients, "client", "clients")}.`;

  if (overdue_requests > 0 && review > 0) {
    return `${base} ${overdue_requests} ${isAre(overdue_requests)} past due, and ${review} ${pluralize(review, "document", "documents")} ${isAre(review)} awaiting your review.`;
  }
  if (overdue_requests > 0) {
    return `${base} ${overdue_requests} ${isAre(overdue_requests)} past due; nothing is awaiting your review.`;
  }
  if (review > 0) {
    return `${base} Nothing is past due, and ${review} ${pluralize(review, "document", "documents")} ${isAre(review)} awaiting your review.`;
  }
  return `${base} Nothing is past due or awaiting your review.`;
}

export interface ActivityItem {
  id: string;
  label: string;
  subject: string;
  context: string | null;
  href: string | null;
  actorType: AuditActorType;
  createdAt: string;
}

function getStringDetail(
  details: Record<string, unknown> | null,
  key: string,
): string | null {
  const value = details?.[key];
  return typeof value === "string" ? value : null;
}

export function getActivityItems(
  logs: AuditLog[],
  requests: DocumentRequest[],
  limit = 6,
): ActivityItem[] {
  const requestById = new Map(
    requests.map((request) => [request.id, request] as const),
  );

  return logs.slice(0, Math.max(0, limit)).map((log) => {
    let requestId: string | null = null;
    if (log.entity_type === "document_request") {
      requestId = log.entity_id;
    } else {
      requestId = getStringDetail(log.details, "request_id");
    }

    const request = requestId ? (requestById.get(requestId) ?? null) : null;
    const label = auditActionLabel(log.action);

    let subject: string;
    let context: string | null = null;
    let href: string | null = null;

    if (request) {
      subject = request.client_name;
      context = request.title;
      href = `/requests/${request.id}`;
    } else if (log.entity_type === "upload") {
      const uploaderName = getStringDetail(log.details, "uploader_name");
      if (uploaderName) {
        subject = uploaderName.trim();
        context = getStringDetail(log.details, "original_filename");
      } else {
        subject = titleCaseStatus(log.entity_type);
      }
    } else {
      subject = titleCaseStatus(log.entity_type);
    }

    return {
      id: log.id,
      label,
      subject,
      context,
      href,
      actorType: log.actor_type,
      createdAt: log.created_at,
    };
  });
}
