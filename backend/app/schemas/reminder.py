from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ReminderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    request_id: UUID
    kind: str
    recipient_email: str
    scheduled_for: datetime
    status: str
    sent_at: datetime | None
