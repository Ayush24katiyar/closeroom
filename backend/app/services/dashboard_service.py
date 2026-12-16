"""Dashboard summary computation (see docs/API_CONTRACT.md §3.8)."""

from datetime import date, datetime, timezone
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.enums import OUTSTANDING_ITEM_STATUSES, RequestItemStatus
from app.models.request import DocumentRequest
from app.repositories.dashboard_repo import DashboardRepository
from app.schemas.dashboard import CloseBlockerItem, DashboardSummary, DashboardTotals


def compute_days_overdue(due_date: date | None, today: date) -> int:
    """Days past ``due_date`` as of ``today``; 0 when not overdue or unset."""
    if due_date is not None and due_date < today:
        return (today - due_date).days
    return 0


def compute_completion_pct(approved_items: int, total_items: int) -> int:
    """Rounded percentage of approved items; 0 when there are no items."""
    if total_items <= 0:
        return 0
    return round(100 * approved_items / total_items)


def build_blocker_item(
    request: DocumentRequest, *, today: date
) -> CloseBlockerItem:
    statuses = [item.status for item in request.items]
    pending_items = sum(1 for status in statuses if status in OUTSTANDING_ITEM_STATUSES)
    uploaded_items = sum(
        1 for status in statuses if status == RequestItemStatus.UPLOADED.value
    )
    approved_items = sum(
        1 for status in statuses if status == RequestItemStatus.APPROVED.value
    )
    total_items = len(statuses)
    return CloseBlockerItem(
        request_id=request.id,
        request_title=request.title,
        client_id=request.client_id,
        client_name=request.client.name,
        period_label=request.period_label,
        due_date=request.due_date,
        days_overdue=compute_days_overdue(request.due_date, today),
        pending_items=pending_items,
        uploaded_items=uploaded_items,
        approved_items=approved_items,
        total_items=total_items,
        completion_pct=compute_completion_pct(approved_items, total_items),
    )


async def get_dashboard_summary(
    session: AsyncSession,
    *,
    firm_id: UUID,
    today: date | None = None,
) -> DashboardSummary:
    today = today or datetime.now(timezone.utc).date()
    repo = DashboardRepository(session)

    active_clients = await repo.count_active_clients(firm_id=firm_id)
    open_requests, overdue_requests = await repo.open_request_counts(
        firm_id=firm_id, today=today
    )
    status_counts = await repo.open_item_status_counts(firm_id=firm_id)
    blockers = await repo.list_blockers(firm_id=firm_id)

    pending_items = sum(
        status_counts.get(status, 0) for status in OUTSTANDING_ITEM_STATUSES
    )
    awaiting_review_items = status_counts.get(RequestItemStatus.UPLOADED.value, 0)

    return DashboardSummary(
        totals=DashboardTotals(
            active_clients=active_clients,
            open_requests=open_requests,
            overdue_requests=overdue_requests,
            pending_items=pending_items,
            awaiting_review_items=awaiting_review_items,
        ),
        blockers=[build_blocker_item(request, today=today) for request in blockers],
    )
