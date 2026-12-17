from datetime import datetime

from pydantic import BaseModel


class EntitlementOut(BaseModel):
    billing_enabled: bool
    entitled: bool
    status: str | None = None
    plan: str | None = None
    grace_until: datetime | None = None
