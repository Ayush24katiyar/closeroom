"""Business logic for checklist templates and their items."""

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, NotFoundError
from app.models.enums import AuditActorType
from app.models.template import ChecklistTemplate, TemplateItem
from app.repositories.template_repo import TemplateRepository
from app.schemas.template import (
    TemplateCreate,
    TemplateItemIn,
    TemplateList,
    TemplateOut,
    TemplateUpdate,
)
from app.services.audit_service import record_audit

ENTITY_TYPE = "checklist_template"


def _serialize_template(template: ChecklistTemplate) -> TemplateOut:
    data = TemplateOut.model_validate(template)
    return data.model_copy(
        update={"items": sorted(data.items, key=lambda item: item.position)}
    )


def _build_items(item_inputs: list[TemplateItemIn]) -> list[TemplateItem]:
    return [
        TemplateItem(
            label=item.label,
            description=item.description,
            position=index,
            required=item.required,
        )
        for index, item in enumerate(item_inputs)
    ]


def _ensure_items_present(item_inputs: list[TemplateItemIn]) -> None:
    if not item_inputs:
        raise AppError(
            "A template needs at least one checklist item.",
            status_code=422,
            code="validation_error",
        )


async def create_template(
    session: AsyncSession,
    *,
    firm_id: UUID,
    actor_user_id: UUID,
    data: TemplateCreate,
) -> TemplateOut:
    _ensure_items_present(data.items)
    repo = TemplateRepository(session)

    template = ChecklistTemplate(
        firm_id=firm_id,
        name=data.name,
        description=data.description,
        is_archived=False,
    )
    await repo.add(template)
    await repo.replace_items(template.id, _build_items(data.items))

    await record_audit(
        session,
        firm_id=firm_id,
        action="template.created",
        entity_type=ENTITY_TYPE,
        entity_id=template.id,
        actor_user_id=actor_user_id,
    )

    created = await repo.get(template.id, firm_id)
    assert created is not None
    return _serialize_template(created)


async def list_templates(
    session: AsyncSession,
    *,
    firm_id: UUID,
    include_archived: bool = False,
    limit: int = 50,
    offset: int = 0,
) -> TemplateList:
    rows, total = await TemplateRepository(session).list(
        firm_id,
        include_archived=include_archived,
        limit=limit,
        offset=offset,
    )
    return TemplateList(
        items=[_serialize_template(row) for row in rows],
        total=total,
    )


async def get_template(
    session: AsyncSession,
    *,
    firm_id: UUID,
    template_id: UUID,
) -> TemplateOut:
    template = await TemplateRepository(session).get(template_id, firm_id)
    if template is None:
        raise NotFoundError("Template not found.")
    return _serialize_template(template)


async def update_template(
    session: AsyncSession,
    *,
    firm_id: UUID,
    actor_user_id: UUID,
    template_id: UUID,
    data: TemplateUpdate,
) -> TemplateOut:
    repo = TemplateRepository(session)
    template = await repo.get(template_id, firm_id)
    if template is None:
        raise NotFoundError("Template not found.")

    fields_set = data.model_fields_set
    if "items" in fields_set and data.items is not None:
        _ensure_items_present(data.items)

    applied = False
    if "name" in fields_set and data.name is not None:
        template.name = data.name
        applied = True
    if "description" in fields_set:
        template.description = data.description
        applied = True
    if "items" in fields_set and data.items is not None:
        await repo.replace_items(template.id, _build_items(data.items))
        applied = True
    if applied:
        await session.flush()

    if applied:
        await record_audit(
            session,
            firm_id=firm_id,
            action="template.updated",
            entity_type=ENTITY_TYPE,
            entity_id=template.id,
            actor_user_id=actor_user_id,
        )

    updated = await repo.get(template.id, firm_id)
    assert updated is not None
    return _serialize_template(updated)


async def archive_template(
    session: AsyncSession,
    *,
    firm_id: UUID,
    actor_user_id: UUID,
    template_id: UUID,
) -> TemplateOut:
    repo = TemplateRepository(session)
    template = await repo.get(template_id, firm_id)
    if template is None:
        raise NotFoundError("Template not found.")

    if not template.is_archived:
        template.is_archived = True
        await session.flush()
        await record_audit(
            session,
            firm_id=firm_id,
            action="template.archived",
            entity_type=ENTITY_TYPE,
            entity_id=template.id,
            actor_user_id=actor_user_id,
            actor_type=AuditActorType.USER.value,
        )

    refreshed = await repo.get(template.id, firm_id)
    assert refreshed is not None
    return _serialize_template(refreshed)


async def restore_template(
    session: AsyncSession,
    *,
    firm_id: UUID,
    actor_user_id: UUID,
    template_id: UUID,
) -> TemplateOut:
    repo = TemplateRepository(session)
    template = await repo.get(template_id, firm_id)
    if template is None:
        raise NotFoundError("Template not found.")

    if template.is_archived:
        template.is_archived = False
        await session.flush()
        await record_audit(
            session,
            firm_id=firm_id,
            action="template.restored",
            entity_type=ENTITY_TYPE,
            entity_id=template.id,
            actor_user_id=actor_user_id,
            actor_type=AuditActorType.USER.value,
        )

    refreshed = await repo.get(template.id, firm_id)
    assert refreshed is not None
    return _serialize_template(refreshed)


async def delete_template(
    session: AsyncSession,
    *,
    firm_id: UUID,
    actor_user_id: UUID,
    template_id: UUID,
) -> None:
    repo = TemplateRepository(session)
    template = await repo.get(template_id, firm_id)
    if template is None:
        raise NotFoundError("Template not found.")

    name = template.name
    await record_audit(
        session,
        firm_id=firm_id,
        action="template.deleted",
        entity_type=ENTITY_TYPE,
        entity_id=template.id,
        actor_user_id=actor_user_id,
        details={"name": name},
    )
    await repo.delete(template)
