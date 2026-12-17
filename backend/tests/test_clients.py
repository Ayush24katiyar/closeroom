"""Clients API tests: CRUD, search/filter/pagination, tenancy, audit."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import func, select

from app.core.security import create_access_token
from app.models.audit import AuditLog
from app.models.client import Client
from app.models.firm import Firm
from app.models.request import DocumentRequest
from app.models.user import User


async def _make_auth(db_session, *, firm_name: str | None = None):
    firm = Firm(name=firm_name or f"Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    user = User(
        firm_id=firm.id,
        email=f"owner-{uuid.uuid4().hex[:10]}@example.com",
        password_hash="test-password-hash",
        full_name="Test Owner",
        email_verified_at=datetime.now(timezone.utc),
    )
    db_session.add(user)
    await db_session.commit()
    token = create_access_token(user.id, firm.id)
    return firm, user, {"Authorization": f"Bearer {token}"}


async def _audits(db_session, firm_id, *, entity_id=None) -> list[AuditLog]:
    stmt = select(AuditLog).where(AuditLog.firm_id == firm_id)
    if entity_id is not None:
        stmt = stmt.where(AuditLog.entity_id == entity_id)
    stmt = stmt.order_by(AuditLog.created_at.asc(), AuditLog.id.asc())
    return list(await db_session.scalars(stmt))


async def test_create_client_returns_201_and_audits(api_client, db_session):
    firm, user, headers = await _make_auth(db_session)
    payload = {
        "name": f"Acme Books {uuid.uuid4().hex[:6]}",
        "contact_name": "Dana Whitfield",
        "contact_email": "dana@example.com",
        "notes": "Prefers email.",
    }
    response = await api_client.post("/clients", json=payload, headers=headers)
    assert response.status_code == 201
    body = response.json()

    assert body["firm_id"] == str(firm.id)
    assert body["name"] == payload["name"]
    assert body["contact_name"] == "Dana Whitfield"
    assert body["contact_email"] == "dana@example.com"
    assert body["notes"] == "Prefers email."
    assert body["status"] == "active"
    assert body["created_at"]
    assert body["updated_at"]

    audits = await _audits(db_session, firm.id, entity_id=uuid.UUID(body["id"]))
    assert [a.action for a in audits] == ["client.created"]
    assert audits[0].entity_type == "client"
    assert audits[0].actor_user_id == user.id
    assert audits[0].actor_type == "user"


async def test_create_client_validation_errors(api_client, db_session):
    _, _, headers = await _make_auth(db_session)

    response = await api_client.post("/clients", json={"name": ""}, headers=headers)
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"

    response = await api_client.post(
        "/clients",
        json={"name": "Bad Email", "contact_email": "not-an-email"},
        headers=headers,
    )
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"


async def test_list_clients_search_status_ordering_and_pagination(api_client, db_session):
    _, _, headers = await _make_auth(db_session)

    async def create(name: str, **extra: object) -> dict:
        response = await api_client.post(
            "/clients", json={"name": name, **extra}, headers=headers
        )
        assert response.status_code == 201
        return response.json()

    await create("alpha co", contact_name="Alice")
    await create("Beta LLC", contact_name="Zoe", contact_email="zoe@beta.example.com")
    gamma = await create("gamma", contact_email="gamma@example.com")

    archive = await api_client.patch(
        f"/clients/{gamma['id']}", json={"status": "archived"}, headers=headers
    )
    assert archive.status_code == 200
    assert archive.json()["status"] == "archived"

    response = await api_client.get("/clients", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 3
    assert [item["name"] for item in data["items"]] == ["alpha co", "Beta LLC", "gamma"]

    response = await api_client.get(
        "/clients", params={"status": "active"}, headers=headers
    )
    data = response.json()
    assert data["total"] == 2
    assert [item["name"] for item in data["items"]] == ["alpha co", "Beta LLC"]

    response = await api_client.get(
        "/clients", params={"status": "archived"}, headers=headers
    )
    data = response.json()
    assert data["total"] == 1
    assert [item["id"] for item in data["items"]] == [gamma["id"]]

    # Case-insensitive substring on name, contact_name and contact_email.
    response = await api_client.get(
        "/clients", params={"search": "ALPHA"}, headers=headers
    )
    data = response.json()
    assert data["total"] == 1
    assert data["items"][0]["name"] == "alpha co"

    response = await api_client.get(
        "/clients", params={"search": "zoe"}, headers=headers
    )
    data = response.json()
    assert data["total"] == 1
    assert data["items"][0]["name"] == "Beta LLC"

    response = await api_client.get(
        "/clients", params={"search": "GAMMA@EXAMPLE"}, headers=headers
    )
    data = response.json()
    assert data["total"] == 1
    assert data["items"][0]["id"] == gamma["id"]

    response = await api_client.get(
        "/clients", params={"limit": 1, "offset": 1}, headers=headers
    )
    data = response.json()
    assert data["total"] == 3
    assert [item["name"] for item in data["items"]] == ["Beta LLC"]

    response = await api_client.get(
        "/clients", params={"limit": 2, "offset": 2}, headers=headers
    )
    data = response.json()
    assert data["total"] == 3
    assert [item["name"] for item in data["items"]] == ["gamma"]

    for params in (
        {"status": "deleted"},
        {"limit": 0},
        {"limit": 201},
        {"offset": -1},
    ):
        response = await api_client.get("/clients", params=params, headers=headers)
        assert response.status_code == 422, params
        assert response.json()["code"] == "validation_error"


async def test_get_client_and_cross_firm_404(api_client, db_session):
    firm, _, headers = await _make_auth(db_session)
    _, _, other_headers = await _make_auth(db_session)

    created = (
        await api_client.post(
            "/clients", json={"name": "Visible Client"}, headers=headers
        )
    ).json()
    client_id = created["id"]

    response = await api_client.get(f"/clients/{client_id}", headers=headers)
    assert response.status_code == 200
    assert response.json() == created

    response = await api_client.get(f"/clients/{uuid.uuid4()}", headers=headers)
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"

    response = await api_client.get(f"/clients/{client_id}", headers=other_headers)
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"

    response = await api_client.patch(
        f"/clients/{client_id}", json={"name": "Hijacked"}, headers=other_headers
    )
    assert response.status_code == 404

    response = await api_client.delete(f"/clients/{client_id}", headers=other_headers)
    assert response.status_code == 404

    response = await api_client.get("/clients", headers=other_headers)
    assert response.status_code == 200
    assert response.json() == {"items": [], "total": 0}

    # The client is untouched and still visible to its own firm.
    response = await api_client.get(f"/clients/{client_id}", headers=headers)
    assert response.status_code == 200
    assert response.json()["name"] == "Visible Client"
    assert response.json()["firm_id"] == str(firm.id)

    response = await api_client.get("/clients")
    assert response.status_code == 401


async def test_patch_client_null_handling_status_transitions_and_audits(
    api_client, db_session
):
    firm, user, headers = await _make_auth(db_session)
    created = (
        await api_client.post(
            "/clients",
            json={
                "name": "Original Name",
                "contact_name": "Pat Contact",
                "contact_email": "pat@example.com",
                "notes": "Some notes",
            },
            headers=headers,
        )
    ).json()
    client_id = created["id"]

    # name: null and status: null are ignored; notes still applies.
    response = await api_client.patch(
        f"/clients/{client_id}",
        json={"name": None, "status": None, "notes": "Only notes changed"},
        headers=headers,
    )
    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Original Name"
    assert body["status"] == "active"
    assert body["notes"] == "Only notes changed"

    # Explicit nulls clear nullable fields.
    response = await api_client.patch(
        f"/clients/{client_id}",
        json={"contact_name": None, "contact_email": None, "notes": None},
        headers=headers,
    )
    assert response.status_code == 200
    body = response.json()
    assert body["contact_name"] is None
    assert body["contact_email"] is None
    assert body["notes"] is None
    assert body["name"] == "Original Name"

    audits = await _audits(db_session, firm.id, entity_id=uuid.UUID(client_id))
    assert [a.action for a in audits] == [
        "client.created",
        "client.updated",
        "client.updated",
    ]

    # Status transitions are audited with their own actions.
    response = await api_client.patch(
        f"/clients/{client_id}", json={"status": "archived"}, headers=headers
    )
    assert response.status_code == 200
    assert response.json()["status"] == "archived"

    response = await api_client.patch(
        f"/clients/{client_id}", json={"status": "active"}, headers=headers
    )
    assert response.status_code == 200
    assert response.json()["status"] == "active"

    audits = await _audits(db_session, firm.id, entity_id=uuid.UUID(client_id))
    assert [a.action for a in audits] == [
        "client.created",
        "client.updated",
        "client.updated",
        "client.archived",
        "client.restored",
    ]
    assert all(a.entity_type == "client" for a in audits)
    assert all(a.actor_user_id == user.id for a in audits)
    assert all(a.actor_type == "user" for a in audits)

    # Invalid status values are rejected.
    response = await api_client.patch(
        f"/clients/{client_id}", json={"status": "deleted"}, headers=headers
    )
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"

    # Combined update of a normal field and status records both audit actions.
    response = await api_client.patch(
        f"/clients/{client_id}",
        json={"name": "Renamed", "status": "archived"},
        headers=headers,
    )
    assert response.status_code == 200
    assert response.json()["name"] == "Renamed"
    assert response.json()["status"] == "archived"
    actions = [
        a.action
        for a in await _audits(db_session, firm.id, entity_id=uuid.UUID(client_id))
    ]
    assert actions.count("client.updated") == 3
    assert actions.count("client.archived") == 2


async def test_delete_client_audits_and_conflicts_with_requests(api_client, db_session):
    firm, user, headers = await _make_auth(db_session)
    _, _, other_headers = await _make_auth(db_session)

    created = (
        await api_client.post(
            "/clients", json={"name": "Deletable Client"}, headers=headers
        )
    ).json()

    response = await api_client.delete(
        f"/clients/{created['id']}", headers=other_headers
    )
    assert response.status_code == 404

    response = await api_client.delete(f"/clients/{created['id']}", headers=headers)
    assert response.status_code == 204
    assert response.content == b""

    response = await api_client.get(f"/clients/{created['id']}", headers=headers)
    assert response.status_code == 404

    remaining = await db_session.scalar(
        select(func.count())
        .select_from(Client)
        .where(Client.id == uuid.UUID(created["id"]))
    )
    assert remaining == 0

    audits = await _audits(db_session, firm.id, entity_id=uuid.UUID(created["id"]))
    deleted = [a for a in audits if a.action == "client.deleted"]
    assert len(deleted) == 1
    assert deleted[0].entity_type == "client"
    assert deleted[0].actor_user_id == user.id
    assert deleted[0].details == {"name": "Deletable Client"}

    with_request = (
        await api_client.post(
            "/clients", json={"name": "Client With Request"}, headers=headers
        )
    ).json()
    request = DocumentRequest(
        firm_id=firm.id,
        client_id=uuid.UUID(with_request["id"]),
        title="FY2026 Books",
    )
    db_session.add(request)
    await db_session.commit()

    response = await api_client.delete(
        f"/clients/{with_request['id']}", headers=headers
    )
    assert response.status_code == 409
    assert response.json() == {
        "detail": "Client has document requests. Archive the client instead.",
        "code": "conflict",
    }

    response = await api_client.get(f"/clients/{with_request['id']}", headers=headers)
    assert response.status_code == 200

    response = await api_client.delete(f"/clients/{uuid.uuid4()}", headers=headers)
    assert response.status_code == 404
