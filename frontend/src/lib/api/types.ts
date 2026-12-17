/**
 * CloseRoom API DTOs — mirrors the backend response schemas.
 * Single source of truth for feature builders; do not redeclare these shapes.
 * Fetch functions live in `src/lib/api/<domain>.ts` and use `apiFetch`.
 */

/* ---------- Auth & firm ---------- */

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
  firm_id: string;
  email_verified: boolean;
  has_password: boolean;
  google_connected: boolean;
}

export interface Firm {
  id: string;
  name: string;
}

export interface AuthResponse {
  user: User;
  firm: Firm;
}

/* ---------- Clients ---------- */

export type ClientStatus = "active" | "archived";

export interface Client {
  id: string;
  firm_id: string;
  name: string;
  contact_name: string | null;
  contact_email: string | null;
  notes: string | null;
  status: ClientStatus;
  created_at: string;
  updated_at: string;
}

export interface ClientList {
  items: Client[];
  total: number;
}

/* ---------- Templates ---------- */

export interface TemplateItemInput {
  label: string;
  description?: string | null;
  required?: boolean;
}

export interface TemplateItem {
  id: string;
  label: string;
  description: string | null;
  position: number;
  required: boolean;
}

export interface Template {
  id: string;
  firm_id: string;
  name: string;
  description: string | null;
  is_archived: boolean;
  items: TemplateItem[];
  created_at: string;
  updated_at: string;
}

export interface TemplateList {
  items: Template[];
  total: number;
}

/* ---------- Document requests & uploads ---------- */

export type RequestStatus =
  | "draft"
  | "sent"
  | "in_progress"
  | "complete"
  | "cancelled";

export type RequestItemStatus =
  | "pending"
  | "uploaded"
  | "approved"
  | "changes_requested";

export interface RequestItemInput {
  label: string;
  description?: string | null;
  required?: boolean;
}

export interface Upload {
  id: string;
  request_item_id: string;
  request_id: string;
  original_filename: string;
  content_type: string | null;
  size_bytes: number;
  uploader_name: string | null;
  created_at: string;
}

export interface RequestItem {
  id: string;
  label: string;
  description: string | null;
  position: number;
  required: boolean;
  status: RequestItemStatus;
  review_note: string | null;
  uploaded_at: string | null;
  approved_at: string | null;
  uploads: Upload[];
}

export interface RequestProgress {
  total: number;
  approved: number;
  uploaded: number;
  pending: number;
  changes_requested: number;
}

export interface DocumentRequest {
  id: string;
  firm_id: string;
  client_id: string;
  client_name: string;
  template_id: string | null;
  title: string;
  period_label: string | null;
  due_date: string | null;
  status: RequestStatus;
  sent_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  items: RequestItem[];
  progress: RequestProgress;
}

export interface RequestList {
  items: DocumentRequest[];
  total: number;
}

export interface SendRequestResponse {
  request: DocumentRequest;
  upload_url: string;
  expires_at: string;
}

/* ---------- Public magic-link upload page ---------- */

export interface PublicUploadItem {
  id: string;
  label: string;
  description: string | null;
  required: boolean;
  status: RequestItemStatus;
  review_note: string | null;
  uploads: Upload[];
}

export interface PublicUploadPage {
  firm_name: string;
  client_name: string;
  request_title: string;
  period_label: string | null;
  due_date: string | null;
  expires_at: string;
  is_expired: boolean;
  can_upload: boolean;
  request_status: RequestStatus;
  items: PublicUploadItem[];
}

/* ---------- Dashboard ---------- */

export interface DashboardTotals {
  active_clients: number;
  open_requests: number;
  overdue_requests: number;
  pending_items: number;
  awaiting_review_items: number;
}

export interface CloseBlockerItem {
  request_id: string;
  request_title: string;
  client_id: string;
  client_name: string;
  period_label: string | null;
  due_date: string | null;
  days_overdue: number;
  pending_items: number;
  uploaded_items: number;
  approved_items: number;
  total_items: number;
  completion_pct: number;
}

export interface DashboardSummary {
  totals: DashboardTotals;
  blockers: CloseBlockerItem[];
}

/* ---------- Audit log ---------- */

export type AuditActorType = "user" | "client" | "system";

export interface AuditLog {
  id: string;
  firm_id: string;
  actor_user_id: string | null;
  actor_type: AuditActorType;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface AuditList {
  items: AuditLog[];
  total: number;
}

/* ---------- Reminders ---------- */

export type ReminderKind = "before_due" | "overdue" | "manual";
export type ReminderStatus = "scheduled" | "sent" | "failed" | "cancelled";

export interface Reminder {
  id: string;
  request_id: string;
  kind: ReminderKind;
  recipient_email: string;
  scheduled_for: string;
  status: ReminderStatus;
  sent_at: string | null;
}
