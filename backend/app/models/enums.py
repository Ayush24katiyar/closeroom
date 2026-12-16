"""String enums for status/kind columns.

Columns store plain strings; use ``SomeEnum.VALUE.value`` (or the enum member,
which is a ``str``) when comparing or assigning.
"""

from enum import StrEnum


class UserRole(StrEnum):
    OWNER = "owner"


class ClientStatus(StrEnum):
    ACTIVE = "active"
    ARCHIVED = "archived"


class RequestStatus(StrEnum):
    DRAFT = "draft"
    SENT = "sent"
    IN_PROGRESS = "in_progress"
    COMPLETE = "complete"
    CANCELLED = "cancelled"


class RequestItemStatus(StrEnum):
    PENDING = "pending"
    UPLOADED = "uploaded"
    APPROVED = "approved"
    CHANGES_REQUESTED = "changes_requested"


class ReminderChannel(StrEnum):
    EMAIL = "email"


class ReminderKind(StrEnum):
    BEFORE_DUE = "before_due"
    OVERDUE = "overdue"
    MANUAL = "manual"


class ReminderStatus(StrEnum):
    SCHEDULED = "scheduled"
    SENT = "sent"
    FAILED = "failed"
    CANCELLED = "cancelled"


class AuditActorType(StrEnum):
    USER = "user"
    CLIENT = "client"
    SYSTEM = "system"


# Requests that are out with the client (used for "open" metrics and uploads).
OPEN_REQUEST_STATUSES: frozenset[str] = frozenset(
    {RequestStatus.SENT.value, RequestStatus.IN_PROGRESS.value}
)

# Request items the client still has to act on.
OUTSTANDING_ITEM_STATUSES: frozenset[str] = frozenset(
    {RequestItemStatus.PENDING.value, RequestItemStatus.CHANGES_REQUESTED.value}
)

# Request statuses in which the request's content may no longer be edited/deleted.
CLOSED_REQUEST_STATUSES: frozenset[str] = frozenset(
    {RequestStatus.COMPLETE.value, RequestStatus.CANCELLED.value}
)
