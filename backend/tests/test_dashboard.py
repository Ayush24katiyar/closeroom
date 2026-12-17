"""Dashboard summary endpoint tests (docs/API_CONTRACT.md §3.8).

Data is arranged directly through ``db_session``; requests are sent with a bearer
token built from ``create_access_token`` so no other feature's HTTP routes are needed.
"""

import uuid
from datetime import date, datetime, timedelta, timezone

from app.core.security import create_access_token
from app.models.client import Client
from app.models.firm import Firm
from app.models.request import DocumentRequest, RequestItem
from app.models.user import User

TODAY = datetime.now(timezone.utc).date()


def _utc(year: int, month: int, day: int, hour: int = 0) -> datetime:
    return datetime(year, month, day, hour, tzinfo=timezone.utc)


async def _seed_owner(db_session, *, firm_name: str = "Dashboard Firm"):
    firm = Firm(name=f"{firm_name} {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    user = User(
        firm_id=firm.id,
        email=f"owner-{uuid.uuid4().hex}@example.com",
        password_hash="not-used-in-tests",
        full_name="Firm Owner",
        email_verified_at=datetime.now(timezone.utc),
    )
    db_session.add(user)
    await db_session.flush()
    token = create_access_token(user.id, firm.id)
    return firm, user, {"Authorization": f"Bearer {token}"}


async def _add_client(db_session, firm, *, status: str = "active", name: str | None = None):
    client = Client(
        firm_id=firm.id,
        name=name or f"Client {uuid.uuid4().hex[:6]}",
        status=status,
    )
    db_session.add(client)
    await db_session.flush()
    return client


async def _add_request(
    db_session,
    firm,
    client,
    *,
    title: str = "Request",
    status: str = "sent",
    due_date: date | None = None,
    created_at: datetime | None = None,
    item_statuses: tuple[str, ...] = ("pending",),
):
    request = DocumentRequest(
        firm_id=firm.id,
        client_id=client.id,
        title=title,
        status=status,
        due_date=due_date,
        created_at=created_at,
    )
    db_session.add(request)
    await db_session.flush()
    for position, item_status in enumerate(item_statuses):
        db_session.add(
            RequestItem(
                request_id=request.id,
                label=f"Document {position + 1}",
                position=position,
                status=item_status,
            )
        )
    await db_session.flush()
    return request


async def test_dashboard_requires_auth(api_client):
    response = await api_client.get("/dashboard/summary")
    assert response.status_code == 401
    assert response.json()["code"] == "unauthorized"


async def test_dashboard_empty_firm_returns_zero_totals_and_no_blockers(
    api_client, db_session
):
    _firm, _user, headers = await _seed_owner(db_session)
    await db_session.commit()

    response = await api_client.get("/dashboard/summary", headers=headers)
    assert response.status_code == 200
    assert response.json() == {
        "totals": {
            "active_clients": 0,
            "open_requests": 0,
            "overdue_requests": 0,
            "pending_items": 0,
            "awaiting_review_items": 0,
        },
        "blockers": [],
    }


async def test_dashboard_totals_scope_clients_and_requests(api_client, db_session):
    firm, _user, headers = await _seed_owner(db_session)
    active_client = await _add_client(db_session, firm, status="active")
    await _add_client(db_session, firm, status="active")
    await _add_client(db_session, firm, status="archived")
    archived_client = await _add_client(db_session, firm, status="archived")

    # Open requests: one overdue, one with today's due date, one with no due date.
    sent_overdue = await _add_request(
        db_session,
        firm,
        active_client,
        title="Sent overdue",
        status="sent",
        due_date=TODAY - timedelta(days=4),
    )
    await _add_request(
        db_session,
        firm,
        active_client,
        title="In progress not overdue",
        status="in_progress",
        due_date=TODAY,
    )
    await _add_request(
        db_session, firm, active_client, title="In progress no due", status="in_progress"
    )

    # Non-open requests never count as open or overdue.
    for status in ("draft", "complete", "cancelled"):
        await _add_request(
            db_session,
            firm,
            active_client,
            title=f"{status} request",
            status=status,
            due_date=TODAY - timedelta(days=10),
        )
    # Archived client's open request still counts for request totals (firm-wide).
    await _add_request(
        db_session,
        firm,
        archived_client,
        title="Archived client request",
        status="sent",
    )
    await db_session.commit()

    response = await api_client.get("/dashboard/summary", headers=headers)
    assert response.status_code == 200
    totals = response.json()["totals"]
    assert totals["active_clients"] == 2
    assert totals["open_requests"] == 4
    assert totals["overdue_requests"] == 1
    # 4 open requests * 1 pending item each; archived client's request is still open.
    assert totals["pending_items"] == 4
    assert sent_overdue.status == "sent"


async def test_dashboard_item_totals_only_include_open_requests(api_client, db_session):
    firm, _user, headers = await _seed_owner(db_session)
    client = await _add_client(db_session, firm)

    await _add_request(
        db_session,
        firm,
        client,
        title="Open request",
        status="sent",
        item_statuses=(
            "pending",
            "pending",
            "changes_requested",
            "uploaded",
            "uploaded",
            "approved",
        ),
    )
    await _add_request(
        db_session,
        firm,
        client,
        title="In progress request",
        status="in_progress",
        item_statuses=("pending", "changes_requested", "uploaded", "approved"),
    )
    await _add_request(
        db_session,
        firm,
        client,
        title="Draft request",
        status="draft",
        item_statuses=("pending", "uploaded"),
    )
    await _add_request(
        db_session,
        firm,
        client,
        title="Complete request",
        status="complete",
        item_statuses=("uploaded", "pending"),
    )
    await _add_request(
        db_session,
        firm,
        client,
        title="Cancelled request",
        status="cancelled",
        item_statuses=("changes_requested",),
    )
    await db_session.commit()

    response = await api_client.get("/dashboard/summary", headers=headers)
    assert response.status_code == 200
    totals = response.json()["totals"]
    # Open only: pending 2+1=3, changes_requested 1+1=2 -> pending_items 5.
    assert totals["pending_items"] == 5
    # Open only: uploaded 2+1=3.
    assert totals["awaiting_review_items"] == 3


async def test_dashboard_blockers_exclude_approved_non_open_and_empty_requests(
    api_client, db_session
):
    firm, _user, headers = await _seed_owner(db_session)
    client = await _add_client(db_session, firm)

    await _add_request(
        db_session,
        firm,
        client,
        title="Fully approved open",
        status="sent",
        item_statuses=("approved", "approved"),
    )
    await _add_request(
        db_session,
        firm,
        client,
        title="Draft with pending",
        status="draft",
        item_statuses=("pending",),
    )
    await _add_request(
        db_session,
        firm,
        client,
        title="Complete with pending",
        status="complete",
        item_statuses=("pending",),
    )
    await _add_request(
        db_session, firm, client, title="Open with no items", status="sent", item_statuses=()
    )
    waiting = await _add_request(
        db_session,
        firm,
        client,
        title="Waiting on client",
        status="in_progress",
        item_statuses=("approved", "pending"),
    )
    await db_session.commit()

    response = await api_client.get("/dashboard/summary", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert [item["request_id"] for item in data["blockers"]] == [str(waiting.id)]
    # Fully approved request still counted among open requests, just not a blocker.
    assert data["totals"]["open_requests"] == 3
    assert data["totals"]["awaiting_review_items"] == 0


async def test_dashboard_blocker_counts_progress_and_overdue_days(
    api_client, db_session
):
    firm, _user, headers = await _seed_owner(db_session)
    client = await _add_client(db_session, firm, name="Dana Whitfield")
    due = TODAY - timedelta(days=5)
    first = await _add_request(
        db_session,
        firm,
        client,
        title="Monthly books",
        status="sent",
        due_date=due,
        item_statuses=(
            "pending",
            "changes_requested",
            "uploaded",
            "approved",
            "approved",
        ),
    )
    second = await _add_request(
        db_session,
        firm,
        client,
        title="Quarterly filing",
        status="in_progress",
        due_date=None,
        item_statuses=("approved", "pending", "uploaded"),
    )
    third = await _add_request(
        db_session,
        firm,
        client,
        title="Annual return",
        status="sent",
        due_date=TODAY + timedelta(days=3),
        item_statuses=("approved", "approved", "pending", "pending"),
    )
    await db_session.commit()

    response = await api_client.get("/dashboard/summary", headers=headers)
    assert response.status_code == 200
    blockers = response.json()["blockers"]
    assert len(blockers) == 3

    by_id = {item["request_id"]: item for item in blockers}
    assert by_id[str(first.id)] == {
        "request_id": str(first.id),
        "request_title": "Monthly books",
        "client_id": str(client.id),
        "client_name": "Dana Whitfield",
        "period_label": None,
        "due_date": due.isoformat(),
        "days_overdue": 5,
        "pending_items": 2,
        "uploaded_items": 1,
        "approved_items": 2,
        "total_items": 5,
        "completion_pct": 40,
    }
    # 1/3 = 33.33 -> 33; no due date -> not overdue.
    assert by_id[str(second.id)]["completion_pct"] == 33
    assert by_id[str(second.id)]["days_overdue"] == 0
    assert by_id[str(second.id)]["due_date"] is None
    # 2/4 = 50; future due date -> not overdue.
    assert by_id[str(third.id)]["completion_pct"] == 50
    assert by_id[str(third.id)]["days_overdue"] == 0
    # Due dates ascending first (overdue due date), then due_date, then null.
    assert [item["request_id"] for item in blockers] == [
        str(first.id),
        str(third.id),
        str(second.id),
    ]


async def test_dashboard_blockers_order_by_due_date_then_created_at(
    api_client, db_session
):
    firm, _user, headers = await _seed_owner(db_session)
    client = await _add_client(db_session, firm)

    overdue_early_created_later = await _add_request(
        db_session,
        firm,
        client,
        title="Due earliest",
        status="sent",
        due_date=TODAY - timedelta(days=6),
        created_at=_utc(2027, 1, 10),
    )
    overdue_created_earlier = await _add_request(
        db_session,
        firm,
        client,
        title="Due later",
        status="sent",
        due_date=TODAY - timedelta(days=2),
        created_at=_utc(2027, 1, 1),
    )
    same_due_later_created = await _add_request(
        db_session,
        firm,
        client,
        title="Same due later created",
        status="sent",
        due_date=TODAY + timedelta(days=3),
        created_at=_utc(2027, 1, 8),
    )
    same_due_earlier_created = await _add_request(
        db_session,
        firm,
        client,
        title="Same due earlier created",
        status="sent",
        due_date=TODAY + timedelta(days=3),
        created_at=_utc(2027, 1, 2),
    )
    no_due_later = await _add_request(
        db_session,
        firm,
        client,
        title="No due later",
        status="in_progress",
        due_date=None,
        created_at=_utc(2027, 1, 5),
    )
    no_due_earlier = await _add_request(
        db_session,
        firm,
        client,
        title="No due earlier",
        status="in_progress",
        due_date=None,
        created_at=_utc(2027, 1, 3),
    )
    await db_session.commit()

    response = await api_client.get("/dashboard/summary", headers=headers)
    assert response.status_code == 200
    ids = [item["request_id"] for item in response.json()["blockers"]]
    assert ids == [
        str(overdue_early_created_later.id),
        str(overdue_created_earlier.id),
        str(same_due_earlier_created.id),
        str(same_due_later_created.id),
        str(no_due_earlier.id),
        str(no_due_later.id),
    ]


async def test_dashboard_blockers_limited_to_fifty(api_client, db_session):
    firm, _user, headers = await _seed_owner(db_session)
    client = await _add_client(db_session, firm)
    created_ids = []
    for index in range(52):
        request = await _add_request(
            db_session,
            firm,
            client,
            title=f"Request {index}",
            status="sent",
            due_date=TODAY - timedelta(days=index),
            created_at=_utc(2027, 1, 1) + timedelta(minutes=index),
        )
        created_ids.append(str(request.id))
    await db_session.commit()

    response = await api_client.get("/dashboard/summary", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert data["totals"]["open_requests"] == 52
    assert len(data["blockers"]) == 50
    # Earliest due dates (largest offsets) sort first; the two latest are dropped.
    assert [item["request_id"] for item in data["blockers"]] == list(
        reversed(created_ids)
    )[:50]


async def test_dashboard_is_firm_scoped(api_client, db_session):
    firm_a, _user_a, headers_a = await _seed_owner(db_session, firm_name="Firm A")
    firm_b, _user_b, _headers_b = await _seed_owner(db_session, firm_name="Firm B")

    client_a = await _add_client(db_session, firm_a, name="Alpha Client")
    client_b = await _add_client(db_session, firm_b, name="Beta Client")
    await _add_request(
        db_session,
        firm_a,
        client_a,
        title="Alpha request",
        status="sent",
        due_date=TODAY - timedelta(days=1),
        item_statuses=("pending",),
    )
    await _add_client(db_session, firm_b)
    await _add_request(
        db_session,
        firm_b,
        client_b,
        title="Beta request",
        status="sent",
        due_date=TODAY - timedelta(days=9),
        item_statuses=("pending", "uploaded", "changes_requested"),
    )
    await db_session.commit()

    response = await api_client.get("/dashboard/summary", headers=headers_a)
    assert response.status_code == 200
    data = response.json()
    assert data["totals"] == {
        "active_clients": 1,
        "open_requests": 1,
        "overdue_requests": 1,
        "pending_items": 1,
        "awaiting_review_items": 0,
    }
    assert [item["client_name"] for item in data["blockers"]] == ["Alpha Client"]
    assert data["blockers"][0]["request_title"] == "Alpha request"
