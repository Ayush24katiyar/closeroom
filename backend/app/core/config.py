"""Application settings loaded from environment / backend/.env."""

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.db.url import normalize_database_url

# backend/ directory — settings paths resolve against this, never against cwd.
BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "CloseRoom API"
    environment: str = "development"
    database_url: str = "postgresql+asyncpg://closeroom:closeroom@localhost:5434/closeroom"
    secret_key: str
    access_token_expire_minutes: int = 10080
    cookie_name: str = "closeroom_session"
    cookie_secure: bool = True
    frontend_url: str = "http://localhost:3000"
    upload_dir: str = "storage/uploads"
    max_upload_bytes: int = 20971520
    allowed_upload_extensions: tuple[str, ...] = (
        "pdf",
        "png",
        "jpg",
        "jpeg",
        "webp",
        "csv",
        "xlsx",
        "docx",
        "txt",
    )
    upload_token_expire_hours: int = 336
    reminder_days_before: int = 2
    reminder_days_overdue: int = 1
    email_dns_validation: bool = True
    brevo_api_key: str = ""
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    email_from_email: str = ""
    email_from_name: str = "CloseRoom"
    jobs_token: str = ""
    backend_url: str = "http://localhost:8000"
    google_client_id: str = ""
    google_client_secret: str = ""
    rate_limit_enabled: bool = True
    # Comma-separated proxy IPs/CIDRs allowed to supply X-Forwarded-For. Empty = trust none.
    trusted_proxy_ips: str = ""
    billing_enabled: bool = False
    stripe_webhook_secret: str = ""
    stripe_price_plan_map: str = ""
    billing_past_due_grace_days: int = 3
    stripe_webhook_tolerance_seconds: int = 300

    @property
    def price_plan_map(self) -> dict[str, str]:
        """Parsed ``stripe_price_plan_map``: price_id -> plan (server-side only)."""
        mapping: dict[str, str] = {}
        for entry in self.stripe_price_plan_map.split(","):
            price_id, sep, plan = entry.partition(":")
            if not sep:
                continue
            price_id = price_id.strip()
            plan = plan.strip()
            if not price_id or not plan or price_id in mapping:
                continue
            mapping[price_id] = plan
        return mapping

    @field_validator("database_url")
    @classmethod
    def _normalize_database_url(cls, value: str) -> str:
        return normalize_database_url(value)

    @field_validator("secret_key")
    @classmethod
    def _validate_secret_key(cls, value: str) -> str:
        value = value.strip()
        lowered = value.lower()
        weak_values = {"changeme", "change-me", "secret", "dev-secret"}
        if (
            len(value) < 32
            or lowered == "replace-with-a-long-random-string"
            or "replace-with" in lowered
            or lowered in weak_values
        ):
            raise ValueError(
                "SECRET_KEY must be a random string of at least 32 characters; "
                'generate one with: python -c "import secrets; print(secrets.token_urlsafe(48))"'
            )
        return value

    @property
    def upload_root(self) -> Path:
        """Absolute upload directory, resolved relative to backend/ when not absolute."""
        path = Path(self.upload_dir)
        if not path.is_absolute():
            path = BACKEND_DIR / path
        return path.resolve()


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
