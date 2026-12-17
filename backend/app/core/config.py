"""Application settings loaded from environment / backend/.env."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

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
    cookie_secure: bool = False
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
    brevo_api_key: str = ""
    email_from_email: str = ""
    email_from_name: str = "CloseRoom"
    jobs_token: str = ""
    backend_url: str = "http://localhost:8000"
    google_client_id: str = ""
    google_client_secret: str = ""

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
