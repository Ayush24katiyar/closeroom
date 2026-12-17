from urllib.parse import urlsplit

from app.core.config import Settings
from app.db.url import normalize_database_url

LOCAL_URL = "postgresql+asyncpg://closeroom:closeroom@localhost:5434/closeroom"


def test_neon_url_converts_scheme_and_ssl_params() -> None:
    raw = (
        "postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/neondb"
        "?sslmode=require&channel_binding=require"
    )
    result = normalize_database_url(raw)
    parts = urlsplit(result)
    assert result.startswith("postgresql+asyncpg://user:pass@ep-xxx-pooler.region.aws.neon.tech/neondb?")
    assert parts.query == "ssl=require"


def test_asyncpg_url_with_ssl_require_stays_valid() -> None:
    raw = "postgresql+asyncpg://user:pass@ep-xxx.aws.neon.tech/neondb?ssl=require"
    assert normalize_database_url(raw) == raw


def test_local_url_unchanged() -> None:
    assert normalize_database_url(LOCAL_URL) == LOCAL_URL


def test_postgres_scheme_variant_converted() -> None:
    raw = "postgres://user:pass@localhost:5432/db?sslmode=verify-full&channel_binding=require"
    result = normalize_database_url(raw)
    assert result == "postgresql+asyncpg://user:pass@localhost:5432/db?ssl=verify-full"


def test_credentials_with_punctuation_preserved() -> None:
    raw = (
        "postgresql://us%40er:p%40ss%3Aw%2Ford%21$@ep-xxx.aws.neon.tech/neondb"
        "?sslmode=require&application_name=closeroom"
    )
    result = normalize_database_url(raw)
    assert "us%40er:p%40ss%3Aw%2Ford%21$@ep-xxx.aws.neon.tech" in result
    assert "application_name=closeroom" in result
    assert "ssl=require" in result


def test_other_ssl_modes_mapped_and_duplicates_dropped() -> None:
    for mode in ("verify-ca", "verify-full", "disable", "allow", "prefer"):
        result = normalize_database_url(
            f"postgresql://u:p@h/db?sslmode={mode}&ssl=require&sslmode=require"
        )
        assert urlsplit(result).query == "ssl=require"
    result = normalize_database_url("postgresql://u:p@h/db?sslmode=verify-ca")
    assert urlsplit(result).query == "ssl=verify-ca"


def test_settings_validator_normalizes_database_url() -> None:
    settings = Settings(
        secret_key="x" * 40,
        database_url=(
            "postgresql://user:pass@ep-xxx.aws.neon.tech/neondb"
            "?sslmode=require&channel_binding=require"
        ),
    )
    assert settings.database_url.endswith("?ssl=require")
    assert settings.database_url.startswith("postgresql+asyncpg://")
