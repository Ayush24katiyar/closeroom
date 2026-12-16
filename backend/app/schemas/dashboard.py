from datetime import date
from uuid import UUID

from pydantic import BaseModel


class DashboardTotals(BaseModel):
    active_clients: int
    open_requests: int
    overdue_requests: int
    pending_items: int
    awaiting_review_items: int


class CloseBlockerItem(BaseModel):
    request_id: UUID
    request_title: str
    client_id: UUID
    client_name: str
    period_label: str | None
    due_date: date | None
    days_overdue: int
    pending_items: int
    uploaded_items: int
    approved_items: int
    total_items: int
    # 0-100, rounded to the nearest integer (0 when there are no items).
    completion_pct: int


class DashboardSummary(BaseModel):
    totals: DashboardTotals
    blockers: list[CloseBlockerItem]
