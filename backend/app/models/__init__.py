"""Importing this package registers every ORM model on ``Base.metadata``."""

from app.models.audit import AuditLog
from app.models.billing import BillingCustomer, StripeEvent, Subscription
from app.models.client import Client
from app.models.email import EmailOutbox
from app.models.firm import Firm
from app.models.reminder import Reminder
from app.models.request import DocumentRequest, RequestItem
from app.models.template import ChecklistTemplate, TemplateItem
from app.models.upload import Upload
from app.models.upload_token import UploadToken
from app.models.user import User
from app.models.verification import VerificationCode

__all__ = [
    "AuditLog",
    "BillingCustomer",
    "ChecklistTemplate",
    "Client",
    "DocumentRequest",
    "EmailOutbox",
    "Firm",
    "Reminder",
    "RequestItem",
    "StripeEvent",
    "Subscription",
    "TemplateItem",
    "Upload",
    "UploadToken",
    "User",
    "VerificationCode",
]
