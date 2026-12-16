"""Pure helpers to turn request ORM rows into ``RequestOut`` DTOs.

Reusable by every feature that returns a request (requests, public uploads, reminders).
Requires the objects' relationships to be eager-loaded (``lazy="raise"`` on the models).
"""

from collections.abc import Iterable, Sequence

from app.models.request import DocumentRequest, RequestItem
from app.schemas.request import RequestItemOut, RequestOut, RequestProgress
from app.schemas.upload import UploadOut

_ITEM_STATUSES = ("pending", "uploaded", "approved", "changes_requested")


def compute_progress(items: Iterable[RequestItem]) -> RequestProgress:
    counts = dict.fromkeys(_ITEM_STATUSES, 0)
    total = 0
    for item in items:
        total += 1
        if item.status in counts:
            counts[item.status] += 1
    return RequestProgress(
        total=total,
        approved=counts["approved"],
        uploaded=counts["uploaded"],
        pending=counts["pending"],
        changes_requested=counts["changes_requested"],
    )


def order_items(items: Iterable[RequestItem]) -> list[RequestItem]:
    """Items in contract order: ``position`` asc, then ``id`` asc."""
    return sorted(items, key=lambda item: (item.position, item.id))


def order_uploads(uploads: Iterable) -> list:
    """Uploads in contract order: ``created_at`` asc, then ``id`` asc."""
    return sorted(uploads, key=lambda upload: (upload.created_at, upload.id))


def serialize_item(item: RequestItem) -> RequestItemOut:
    """``item.uploads`` must be loaded."""
    return RequestItemOut(
        id=item.id,
        label=item.label,
        description=item.description,
        position=item.position,
        required=item.required,
        status=item.status,
        review_note=item.review_note,
        uploaded_at=item.uploaded_at,
        approved_at=item.approved_at,
        uploads=[UploadOut.model_validate(upload) for upload in order_uploads(item.uploads)],
    )


def serialize_request(
    request: DocumentRequest,
    *,
    client_name: str | None = None,
    items: Sequence[RequestItem] | None = None,
) -> RequestOut:
    """Build a ``RequestOut``.

    ``request.items`` with each item's ``uploads`` loaded is required unless ``items`` is
    passed explicitly; ``client_name`` is taken from ``request.client.name`` when omitted.
    """
    item_list = order_items(request.items if items is None else items)
    if client_name is None:
        client_name = request.client.name
    return RequestOut(
        id=request.id,
        firm_id=request.firm_id,
        client_id=request.client_id,
        client_name=client_name,
        template_id=request.template_id,
        title=request.title,
        period_label=request.period_label,
        due_date=request.due_date,
        status=request.status,
        sent_at=request.sent_at,
        completed_at=request.completed_at,
        created_at=request.created_at,
        updated_at=request.updated_at,
        items=[serialize_item(item) for item in item_list],
        progress=compute_progress(item_list),
    )
