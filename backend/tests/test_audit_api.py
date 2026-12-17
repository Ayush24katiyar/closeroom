"""Audit log endpoint tests (docs/API_CONTRACT.md §3.9)."""

import uuid
from datetime import datetime, timezone

from app.core.security import create_access_token
from app.models.audit import AuditLog
from app.models.firm import Firm
from app.models.user import User


def _utc(day: int, hour: int = 0) -> datetime:
    return datetime(2027, 1, day, hour, tzinfo=timezone.utc)


async def _seed_owner(db_session, *, firm_name: str = "Audit Firm"):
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


def _log(
    firm_id,
    *,
    action: str,
    entity_type: str,
    entity_id=None,
    actor_user_id=None,
    actor_type: str = "user",
    details: dict | None = None,
    created_at: datetime,
) -> AuditLog:
    return AuditLog(
        id=uuid.uuid4(),
        firm_id=firm_id,
        actor_user_id=actor_user_id,
        actor_type=actor_type,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details,
        created_at=created_at,
    )


async def test_audit_requires_auth(api_client):
    response = await api_client.get("/audit")
    assert response.status_code == 401
    assert response.json()["code"] == "unauthorized"


async def test_audit_lists_newest_first_with_total_and_dto_shape(
    api_client, db_session
):
    firm, user, headers = await _seed_owner(db_session)
    client_id = uuid.uuid4()
    oldest = _log(
        firm.id,
        action="client.created",
        entity_type="client",
        entity_id=client_id,
        actor_user_id=user.id,
        details={"name": "Dana"},
        created_at=_utc(1, 9),
    )
    middle = _log(
        firm.id,
        action="client.updated",
        entity_type="client",
        entity_id=client_id,
        actor_user_id=user.id,
        created_at=_utc(2, 9),
    )
    newest = _log(
        firm.id,
        action="client.archived",
        entity_type="client",
        entity_id=client_id,
        actor_user_id=user.id,
        created_at=_utc(3, 9),
    )
    db_session.add_all([middle, oldest, newest])
    await db_session.commit()

    response = await api_client.get("/audit", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 3
    assert [item["action"] for item in data["items"]] == [
        "client.archived",
        "client.updated",
        "client.created",
    ]
    assert [item["id"] for item in data["items"]] == [
        str(newest.id),
        str(middle.id),
        str(oldest.id),
    ]
    first = data["items"][0]
    assert set(first) == {
        "id",
        "firm_id",
        "actor_user_id",
        "actor_type",
        "action",
        "entity_type",
        "entity_id",
        "details",
        "created_at",
    }
    assert first["firm_id"] == str(firm.id)
    assert first["actor_user_id"] == str(user.id)
    assert first["actor_type"] == "user"
    assert first["entity_type"] == "client"
    assert first["entity_id"] == str(client_id)
    assert first["details"] is None
    assert data["items"][2]["details"] == {"name": "Dana"}


async def test_audit_filters_by_entity_type_and_entity_id(api_client, db_session):
    firm, _user, headers = await _seed_owner(db_session)
    client_id = uuid.uuid4()
    other_client_id = uuid.uuid4()
    request_id = uuid.uuid4()
    db_session.add_all(
        [
            _log(
                firm.id,
                action="client.created",
                entity_type="client",
                entity_id=client_id,
                created_at=_utc(1),
            ),
            _log(
                firm.id,
                action="client.updated",
                entity_type="client",
                entity_id=client_id,
                created_at=_utc(2),
            ),
            _log(
                firm.id,
                action="client.created",
                entity_type="client",
                entity_id=other_client_id,
                created_at=_utc(3),
            ),
            _log(
                firm.id,
                action="request.sent",
                entity_type="document_request",
                entity_id=request_id,
                created_at=_utc(4),
            ),
            _log(
                firm.id,
                action="reminder.sent",
                entity_type="document_request",
                entity_id=request_id,
                actor_type="system",
                created_at=_utc(5),
            ),
        ]
    )
    await db_session.commit()

    by_type = await api_client.get(
        "/audit", params={"entity_type": "client"}, headers=headers
    )
    assert by_type.status_code == 200
    assert by_type.json()["total"] == 3
    assert {item["entity_type"] for item in by_type.json()["items"]} == {"client"}

    by_type_and_id = await api_client.get(
        "/audit",
        params={"entity_type": "client", "entity_id": str(client_id)},
        headers=headers,
    )
    assert by_type_and_id.status_code == 200
    assert by_type_and_id.json()["total"] == 2
    assert [item["action"] for item in by_type_and_id.json()["items"]] == [
        "client.updated",
        "client.created",
    ]

    by_id = await api_client.get(
        "/audit", params={"entity_id": str(request_id)}, headers=headers
    )
    assert by_id.status_code == 200
    assert by_id.json()["total"] == 2
    assert [item["action"] for item in by_id.json()["items"]] == [
        "reminder.sent",
        "request.sent",
    ]

    no_match = await api_client.get(
        "/audit",
        params={"entity_type": "upload", "entity_id": str(client_id)},
        headers=headers,
    )
    assert no_match.status_code == 200
    assert no_match.json() == {"items": [], "total": 0}


async def test_audit_pagination(api_client, db_session):
    firm, _user, headers = await _seed_owner(db_session)
    logs = [
        _log(
            firm.id,
            action="client.updated",
            entity_type="client",
            entity_id=uuid.uuid4(),
            created_at=_utc(day + 1),
        )
        for day in range(5)
    ]
    db_session.add_all(logs)
    await db_session.commit()
    ordered_ids = [str(log.id) for log in reversed(logs)]

    first_page = await api_client.get(
        "/audit", params={"limit": 2, "offset": 0}, headers=headers
    )
    assert first_page.status_code == 200
    assert first_page.json()["total"] == 5
    assert [item["id"] for item in first_page.json()["items"]] == ordered_ids[:2]

    second_page = await api_client.get(
        "/audit", params={"limit": 2, "offset": 2}, headers=headers
    )
    assert second_page.status_code == 200
    assert second_page.json()["total"] == 5
    assert [item["id"] for item in second_page.json()["items"]] == ordered_ids[2:4]

    last_page = await api_client.get(
        "/audit", params={"limit": 2, "offset": 4}, headers=headers
    )
    assert last_page.status_code == 200
    assert last_page.json()["total"] == 5
    assert [item["id"] for item in last_page.json()["items"]] == ordered_ids[4:]

    beyond = await api_client.get(
        "/audit", params={"limit": 50, "offset": 10}, headers=headers
    )
    assert beyond.status_code == 200
    assert beyond.json() == {"items": [], "total": 5}


async def test_audit_is_firm_scoped(api_client, db_session):
    firm_a, _user_a, headers_a = await _seed_owner(db_session, firm_name="Firm A")
    firm_b, _user_b, _headers_b = await _seed_owner(db_session, firm_name="Firm B")
    same_entity_id = uuid.uuid4()
    log_a = _log(
        firm_a.id,
        action="client.created",
        entity_type="client",
        entity_id=same_entity_id,
        created_at=_utc(1),
    )
    log_b = _log(
        firm_b.id,
        action="client.created",
        entity_type="client",
        entity_id=same_entity_id,
        created_at=_utc(2),
    )
    db_session.add_all([log_a, log_b])
    await db_session.commit()

    response = await api_client.get("/audit", headers=headers_a)
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    assert [item["id"] for item in data["items"]] == [str(log_a.id)]
    assert data["items"][0]["firm_id"] == str(firm_a.id)

    filtered = await api_client.get(
        "/audit", params={"entity_id": str(same_entity_id)}, headers=headers_a
    )
    assert filtered.status_code == 200
    assert [item["id"] for item in filtered.json()["items"]] == [str(log_a.id)]


async def test_audit_rejects_invalid_query_params(api_client, db_session):
    _firm, _user, headers = await _seed_owner(db_session)
    await db_session.commit()

    cases = [
        {"entity_id": "not-a-uuid"},
        {"limit": 0},
        {"limit": 201},
        {"limit": "abc"},
        {"offset": -1},
    ]
    for params in cases:
        response = await api_client.get("/audit", params=params, headers=headers)
        assert response.status_code == 422, params
        body = response.json()
        assert body["code"] == "validation_error"
        assert isinstance(body["errors"], list)

    # Boundary values are accepted.
    ok_max = await api_client.get(
        "/audit", params={"limit": 200, "offset": 0}, headers=headers
    )
    assert ok_max.status_code == 200
    assert ok_max.json() == {"items": [], "total": 0}
