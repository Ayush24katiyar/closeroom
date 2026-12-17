"""Checklist template API tests: CRUD, items replacement, archive, tenancy, audit."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import func, select

from app.core.security import create_access_token
from app.models.audit import AuditLog
from app.models.firm import Firm
from app.models.request import DocumentRequest
from app.models.template import TemplateItem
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


async def test_create_template_positions_defaults_and_audit(api_client, db_session):
    firm, user, headers = await _make_auth(db_session)
    payload = {
        "name": "Monthly bookkeeping",
        "description": "Core monthly documents",
        "items": [
            {"label": "Bank statements"},
            {"label": "Payroll report", "description": "PDF export", "required": False},
        ],
    }
    response = await api_client.post("/templates", json=payload, headers=headers)
    assert response.status_code == 201
    body = response.json()

    assert body["firm_id"] == str(firm.id)
    assert body["name"] == "Monthly bookkeeping"
    assert body["description"] == "Core monthly documents"
    assert body["is_archived"] is False
    assert body["created_at"]
    assert body["updated_at"]
    assert [(item["position"], item["label"]) for item in body["items"]] == [
        (0, "Bank statements"),
        (1, "Payroll report"),
    ]
    assert body["items"][0]["required"] is True
    assert body["items"][0]["description"] is None
    assert body["items"][1]["required"] is False
    assert body["items"][1]["description"] == "PDF export"
    assert all(item["id"] for item in body["items"])

    audits = await _audits(db_session, firm.id, entity_id=uuid.UUID(body["id"]))
    assert [a.action for a in audits] == ["template.created"]
    assert audits[0].entity_type == "checklist_template"
    assert audits[0].actor_user_id == user.id
    assert audits[0].actor_type == "user"


async def test_create_template_validation_errors(api_client, db_session):
    _, _, headers = await _make_auth(db_session)

    response = await api_client.post(
        "/templates", json={"name": "No items", "items": []}, headers=headers
    )
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"

    response = await api_client.post(
        "/templates",
        json={"name": "Blank label", "items": [{"label": ""}]},
        headers=headers,
    )
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"

    response = await api_client.post(
        "/templates",
        json={"name": "", "items": [{"label": "Something"}]},
        headers=headers,
    )
    assert response.status_code == 422


async def test_list_templates_archive_filter_ordering_and_pagination(
    api_client, db_session
):
    _, _, headers = await _make_auth(db_session)
    _, _, other_headers = await _make_auth(db_session)

    async def create(name: str, count: int) -> dict:
        items = [{"label": f"Item {i}"} for i in range(count)]
        response = await api_client.post(
            "/templates", json={"name": name, "items": items}, headers=headers
        )
        assert response.status_code == 201
        return response.json()

    await create("Zeta checklist", 1)
    alpha = await create("alpha checklist", 2)
    beta = await create("Beta checklist", 3)

    response = await api_client.post(
        f"/templates/{beta['id']}/archive", headers=headers
    )
    assert response.status_code == 200
    assert response.json()["is_archived"] is True

    response = await api_client.get("/templates", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 2
    assert [t["name"] for t in data["items"]] == ["alpha checklist", "Zeta checklist"]
    assert [item["label"] for item in data["items"][0]["items"]] == ["Item 0", "Item 1"]

    response = await api_client.get(
        "/templates", params={"include_archived": "false"}, headers=headers
    )
    data = response.json()
    assert data["total"] == 2
    assert [t["name"] for t in data["items"]] == ["alpha checklist", "Zeta checklist"]

    response = await api_client.get(
        "/templates", params={"include_archived": "true"}, headers=headers
    )
    data = response.json()
    assert data["total"] == 3
    assert [t["name"] for t in data["items"]] == [
        "alpha checklist",
        "Beta checklist",
        "Zeta checklist",
    ]

    response = await api_client.get(
        "/templates",
        params={"include_archived": "true", "limit": 1, "offset": 1},
        headers=headers,
    )
    data = response.json()
    assert data["total"] == 3
    assert [t["name"] for t in data["items"]] == ["Beta checklist"]
    assert len(data["items"][0]["items"]) == 3

    for params in ({"limit": 0}, {"limit": 201}, {"offset": -1}):
        response = await api_client.get("/templates", params=params, headers=headers)
        assert response.status_code == 422, params
        assert response.json()["code"] == "validation_error"

    response = await api_client.get(
        "/templates", params={"include_archived": "true"}, headers=other_headers
    )
    assert response.status_code == 200
    assert response.json() == {"items": [], "total": 0}

    # Sanity check the alpha template still exists with its items.
    assert alpha["id"]


async def test_get_template_and_cross_firm_404(api_client, db_session):
    _, _, headers = await _make_auth(db_session)
    _, _, other_headers = await _make_auth(db_session)

    created = (
        await api_client.post(
            "/templates",
            json={"name": "Visible Template", "items": [{"label": "One"}]},
            headers=headers,
        )
    ).json()
    template_id = created["id"]

    response = await api_client.get(f"/templates/{template_id}", headers=headers)
    assert response.status_code == 200
    assert response.json() == created

    response = await api_client.get(f"/templates/{uuid.uuid4()}", headers=headers)
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"

    response = await api_client.get(f"/templates/{template_id}", headers=other_headers)
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"

    response = await api_client.patch(
        f"/templates/{template_id}",
        json={"name": "Hijacked"},
        headers=other_headers,
    )
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"

    for action in ("archive", "restore"):
        response = await api_client.post(
            f"/templates/{template_id}/{action}", headers=other_headers
        )
        assert response.status_code == 404
        assert response.json()["code"] == "not_found"

    response = await api_client.delete(f"/templates/{template_id}", headers=other_headers)
    assert response.status_code == 404

    for method, path in (
        ("get", f"/templates/{uuid.uuid4()}"),
        ("patch", f"/templates/{uuid.uuid4()}"),
        ("post", f"/templates/{uuid.uuid4()}/archive"),
        ("post", f"/templates/{uuid.uuid4()}/restore"),
        ("delete", f"/templates/{uuid.uuid4()}"),
    ):
        kwargs = {"json": {"name": "X"}} if method == "patch" else {}
        response = await getattr(api_client, method)(path, headers=headers, **kwargs)
        assert response.status_code == 404, (method, path)

    # Untouched for the owning firm.
    response = await api_client.get(f"/templates/{template_id}", headers=headers)
    assert response.status_code == 200
    assert response.json()["name"] == "Visible Template"

    response = await api_client.get("/templates")
    assert response.status_code == 401


async def test_patch_template_replaces_items_and_validates(api_client, db_session):
    firm, user, headers = await _make_auth(db_session)
    created = (
        await api_client.post(
            "/templates",
            json={
                "name": "Original Template",
                "description": "Original description",
                "items": [
                    {"label": "A"},
                    {"label": "B", "required": False},
                    {"label": "C"},
                ],
            },
            headers=headers,
        )
    ).json()
    template_id = created["id"]
    old_item_ids = [uuid.UUID(item["id"]) for item in created["items"]]

    response = await api_client.patch(
        f"/templates/{template_id}",
        json={"name": "Renamed Template", "description": "Updated description"},
        headers=headers,
    )
    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Renamed Template"
    assert body["description"] == "Updated description"
    assert [item["label"] for item in body["items"]] == ["A", "B", "C"]
    assert [uuid.UUID(item["id"]) for item in body["items"]] == old_item_ids

    response = await api_client.patch(
        f"/templates/{template_id}",
        json={
            "items": [
                {"label": "Bank statements"},
                {"label": "Payroll", "description": "Q1", "required": False},
            ]
        },
        headers=headers,
    )
    assert response.status_code == 200
    body = response.json()
    assert [(item["position"], item["label"]) for item in body["items"]] == [
        (0, "Bank statements"),
        (1, "Payroll"),
    ]
    assert body["items"][0]["required"] is True
    assert body["items"][0]["description"] is None
    assert body["items"][1]["required"] is False
    assert body["items"][1]["description"] == "Q1"
    new_item_ids = [uuid.UUID(item["id"]) for item in body["items"]]
    assert not set(new_item_ids) & set(old_item_ids)

    item_count = await db_session.scalar(
        select(func.count())
        .select_from(TemplateItem)
        .where(TemplateItem.template_id == uuid.UUID(template_id))
    )
    assert item_count == 2
    old_count = await db_session.scalar(
        select(func.count()).select_from(TemplateItem).where(TemplateItem.id.in_(old_item_ids))
    )
    assert old_count == 0

    # Empty items list is rejected and leaves existing items intact.
    response = await api_client.patch(
        f"/templates/{template_id}", json={"items": []}, headers=headers
    )
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"

    response = await api_client.get(f"/templates/{template_id}", headers=headers)
    assert response.status_code == 200
    assert [item["label"] for item in response.json()["items"]] == [
        "Bank statements",
        "Payroll",
    ]

    # description: null clears; name: null and items: null are ignored.
    response = await api_client.patch(
        f"/templates/{template_id}",
        json={"description": None, "name": None, "items": None},
        headers=headers,
    )
    assert response.status_code == 200
    body = response.json()
    assert body["description"] is None
    assert body["name"] == "Renamed Template"
    assert [item["label"] for item in body["items"]] == [
        "Bank statements",
        "Payroll",
    ]

    audits = await _audits(db_session, firm.id, entity_id=uuid.UUID(template_id))
    actions = [a.action for a in audits]
    assert actions.count("template.updated") == 3
    assert actions.count("template.created") == 1
    assert all(a.entity_type == "checklist_template" for a in audits)
    assert all(a.actor_user_id == user.id for a in audits)


async def test_archive_restore_idempotent_and_audited(api_client, db_session):
    firm, user, headers = await _make_auth(db_session)
    created = (
        await api_client.post(
            "/templates",
            json={"name": "Archivable Template", "items": [{"label": "One"}]},
            headers=headers,
        )
    ).json()
    template_id = created["id"]

    response = await api_client.post(
        f"/templates/{template_id}/archive", headers=headers
    )
    assert response.status_code == 200
    assert response.json()["is_archived"] is True

    # Hidden from the default list while archived.
    response = await api_client.get("/templates", headers=headers)
    assert response.json()["total"] == 0

    # Idempotent repeat succeeds without another audit entry.
    response = await api_client.post(
        f"/templates/{template_id}/archive", headers=headers
    )
    assert response.status_code == 200
    assert response.json()["is_archived"] is True

    response = await api_client.post(
        f"/templates/{template_id}/restore", headers=headers
    )
    assert response.status_code == 200
    assert response.json()["is_archived"] is False

    response = await api_client.get("/templates", headers=headers)
    assert response.json()["total"] == 1

    # Idempotent repeat succeeds without another audit entry.
    response = await api_client.post(
        f"/templates/{template_id}/restore", headers=headers
    )
    assert response.status_code == 200
    assert response.json()["is_archived"] is False

    audits = await _audits(db_session, firm.id, entity_id=uuid.UUID(template_id))
    assert [a.action for a in audits] == [
        "template.created",
        "template.archived",
        "template.restored",
    ]
    assert all(a.entity_type == "checklist_template" for a in audits)
    assert all(a.actor_user_id == user.id for a in audits)


async def test_delete_template_nulls_request_reference_and_audits(
    api_client, db_session
):
    firm, user, headers = await _make_auth(db_session)

    created = (
        await api_client.post(
            "/templates",
            json={
                "name": "Deletable Template",
                "items": [{"label": "One"}, {"label": "Two"}],
            },
            headers=headers,
        )
    ).json()
    template_id = created["id"]

    client = (
        await api_client.post(
            "/clients", json={"name": "Client For Request"}, headers=headers
        )
    ).json()

    request = DocumentRequest(
        firm_id=firm.id,
        client_id=uuid.UUID(client["id"]),
        template_id=uuid.UUID(template_id),
        title="FY2026 Books",
    )
    db_session.add(request)
    await db_session.commit()
    request_id = request.id

    response = await api_client.delete(f"/templates/{template_id}", headers=headers)
    assert response.status_code == 204
    assert response.content == b""

    response = await api_client.get(f"/templates/{template_id}", headers=headers)
    assert response.status_code == 404

    template_id_after = await db_session.scalar(
        select(DocumentRequest.template_id).where(DocumentRequest.id == request_id)
    )
    assert template_id_after is None
    request_count = await db_session.scalar(
        select(func.count())
        .select_from(DocumentRequest)
        .where(DocumentRequest.id == request_id)
    )
    assert request_count == 1

    item_count = await db_session.scalar(
        select(func.count())
        .select_from(TemplateItem)
        .where(TemplateItem.template_id == uuid.UUID(template_id))
    )
    assert item_count == 0

    audits = await _audits(db_session, firm.id, entity_id=uuid.UUID(template_id))
    deleted = [a for a in audits if a.action == "template.deleted"]
    assert len(deleted) == 1
    assert deleted[0].entity_type == "checklist_template"
    assert deleted[0].actor_user_id == user.id
    assert deleted[0].details == {"name": "Deletable Template"}

    # Archived templates can also be deleted.
    archived = (
        await api_client.post(
            "/templates",
            json={"name": "Archived Then Deleted", "items": [{"label": "One"}]},
            headers=headers,
        )
    ).json()
    await api_client.post(f"/templates/{archived['id']}/archive", headers=headers)
    response = await api_client.delete(f"/templates/{archived['id']}", headers=headers)
    assert response.status_code == 204
    response = await api_client.get(f"/templates/{archived['id']}", headers=headers)
    assert response.status_code == 404
