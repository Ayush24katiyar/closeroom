"""Database URL normalization for SQLAlchemy asyncpg engines."""

from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

_POSTGRES_SCHEMES = {"postgres", "postgresql", "postgresql+asyncpg"}


def normalize_database_url(url: str) -> str:
    """Convert libpq-style Postgres URLs into asyncpg-compatible SQLAlchemy URLs.

    Neon hands out ``postgresql://...?sslmode=require&channel_binding=require``.
    asyncpg expects ``postgresql+asyncpg://`` and an ``ssl`` query parameter
    rather than ``sslmode`` / ``channel_binding``.
    """
    parts = urlsplit(url)
    if parts.scheme not in _POSTGRES_SCHEMES:
        return url

    scheme = "postgresql+asyncpg" if parts.scheme in {"postgres", "postgresql"} else parts.scheme

    ssl_value: str | None = None
    sslmode_value: str | None = None
    kept: list[tuple[str, str]] = []
    for key, value in parse_qsl(parts.query, keep_blank_values=True):
        if key == "channel_binding":
            continue
        if key == "sslmode":
            sslmode_value = value
            continue
        if key == "ssl":
            if ssl_value is None:
                ssl_value = value
            continue
        kept.append((key, value))

    final_ssl = ssl_value if ssl_value is not None else sslmode_value
    if final_ssl is not None:
        kept.append(("ssl", final_ssl))

    query = urlencode(kept)
    return urlunsplit((scheme, parts.netloc, parts.path, query, parts.fragment))
