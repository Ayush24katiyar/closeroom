import { titleCaseStatus } from "@/lib/utils";

/**
 * Human-readable labels for canonical audit actions (docs/API_CONTRACT.md §4).
 * Unknown actions fall back to a title-cased version of the raw key.
 */
const ACTION_LABELS: Record<string, string> = {
  "user.registered": "User registered",
  "client.created": "Client created",
  "client.updated": "Client updated",
  "client.archived": "Client archived",
  "client.restored": "Client restored",
  "client.deleted": "Client deleted",
  "template.created": "Template created",
  "template.updated": "Template updated",
  "template.archived": "Template archived",
  "template.restored": "Template restored",
  "template.deleted": "Template deleted",
  "request.created": "Request created",
  "request.updated": "Request updated",
  "request.sent": "Request sent",
  "request.deleted": "Request deleted",
  "request.completed": "Request completed",
  "request_item.approved": "Document approved",
  "request_item.changes_requested": "Changes requested",
  "reminder.sent": "Reminder sent",
  "upload.created": "Upload received",
  "upload.deleted": "Upload deleted",
  "user.profile_updated": "Profile updated",
  "user.password_changed": "Password changed",
  "user.password_reset": "Password reset",
  "user.email_changed": "Email changed",
  "user.email_verified": "Email verified",
  "user.google_linked": "Google sign-in linked",
};

export function auditActionLabel(action: string): string {
  const known = ACTION_LABELS[action];
  if (known) return known;
  const humanized = titleCaseStatus(action.replace(/\./g, " "));
  return humanized || action;
}
