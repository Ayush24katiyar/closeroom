"""Shared pytest fixtures for the CloseRoom backend.

Design notes for feature builders
---------------------------------
* **Isolated database per pytest session.** ``test_database`` creates
  ``closeroom_test_<8 hex>`` on the PostgreSQL server from ``settings.database_url``
  (connecting through the ``postgres`` maintenance DB), builds the schema with
  ``Base.metadata.create_all`` and drops it ``WITH (FORCE)`` at session end. Parallel
  test runs therefore never share or collide on a database.
* **``api_client``** — ``httpx.AsyncClient`` bound to the FastAPI app with
  ``base_url="http://test/api/v1"``. The ``get_db`` dependency is overridden to yield
  sessions on the test database with the same commit/rollback semantics as production.
* **``db_session``** — a plain ``AsyncSession`` on the test database for arranging and
  asserting data directly. Commit explicitly for anything that must persist; uncommitted
  work is rolled back at teardown.
* **``clean_database``** (autouse, function-scoped) — truncates every ORM table
  (``RESTART IDENTITY CASCADE``) after each test, including on failure, so each test
  starts with an empty database and committed rows never leak between tests.
* **One event loop.** ``[tool.pytest.ini_options]`` pins both the fixture loop scope and
  the test loop scope to ``session``. Async fixtures that create their own engines or
  clients should be declared with ``@pytest_asyncio.fixture(loop_scope="session")``
  (session-scoped fixtures) or simply ``@pytest_asyncio.fixture`` (function-scoped,
  inherits the session loop), and must not spin up extra event loops.
* ``test_database.sessionmaker`` is available when a test needs extra sessions.
"""

import secrets
from collections.abc import AsyncIterator
from dataclasses import dataclass

import asyncpg
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

import app.models  # noqa: F401  — registers all ORM models on Base.metadata
from app.core.config import settings
from app.db.base import Base
from app.db.session import get_db
from app.main import app

TEST_DB_PREFIX = "closeroom_test_"


@dataclass
class TestDatabase:
    name: str
    url: str
    engine: AsyncEngine
    sessionmaker: async_sessionmaker[AsyncSession]


def _server_kwargs() -> dict:
    url = make_url(settings.database_url)
    return {
        "user": url.username,
        "password": url.password,
        "host": url.host or "localhost",
        "port": url.port or 5432,
    }


async def _connect_admin() -> asyncpg.Connection:
    return await asyncpg.connect(database="postgres", **_server_kwargs())


@pytest_asyncio.fixture(scope="session", loop_scope="session")
async def test_database() -> AsyncIterator[TestDatabase]:
    base_url = make_url(settings.database_url)
    db_name = f"{TEST_DB_PREFIX}{secrets.token_hex(4)}"

    admin = await _connect_admin()
    try:
        await admin.execute(f'CREATE DATABASE "{db_name}"')
    finally:
        await admin.close()

    test_url = base_url.set(database=db_name).render_as_string(hide_password=False)
    engine = create_async_engine(test_url, pool_pre_ping=True)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        yield TestDatabase(
            name=db_name,
            url=test_url,
            engine=engine,
            sessionmaker=async_sessionmaker(engine, expire_on_commit=False),
        )
    finally:
        await engine.dispose()
        admin = await _connect_admin()
        try:
            await admin.execute(f'DROP DATABASE IF EXISTS "{db_name}" WITH (FORCE)')
        finally:
            await admin.close()


@pytest.fixture(autouse=True)
def disable_email_dns_validation(monkeypatch) -> None:
    """Keep the suite offline: tests that exercise DNS opt back in explicitly."""
    monkeypatch.setattr(settings, "email_dns_validation", False)


@pytest.fixture(autouse=True)
def disable_rate_limiting(monkeypatch) -> None:
    """Tests are rate-limit free unless they explicitly opt in."""
    from app.core.rate_limit import reset_rate_limits

    monkeypatch.setattr(settings, "rate_limit_enabled", False)
    reset_rate_limits()
    yield
    reset_rate_limits()


@pytest_asyncio.fixture(autouse=True, loop_scope="session")
async def clean_database(test_database: TestDatabase) -> AsyncIterator[None]:
    """Wipe every table after each test so committed rows never leak between tests."""
    try:
        yield
    finally:
        table_names = ", ".join(table.name for table in Base.metadata.sorted_tables)
        async with test_database.engine.begin() as conn:
            await conn.execute(text(f"TRUNCATE TABLE {table_names} RESTART IDENTITY CASCADE"))


@pytest_asyncio.fixture(loop_scope="session")
async def api_client(test_database: TestDatabase) -> AsyncIterator[AsyncClient]:
    """HTTP client for the real FastAPI app, backed by the per-session test database."""

    async def _get_test_db() -> AsyncIterator[AsyncSession]:
        async with test_database.sessionmaker() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    previous_override = app.dependency_overrides.get(get_db)
    app.dependency_overrides[get_db] = _get_test_db
    transport = ASGITransport(app=app)
    try:
        async with AsyncClient(transport=transport, base_url="http://test/api/v1") as client:
            yield client
    finally:
        if previous_override is None:
            app.dependency_overrides.pop(get_db, None)
        else:
            app.dependency_overrides[get_db] = previous_override


@pytest_asyncio.fixture(loop_scope="session")
async def db_session(test_database: TestDatabase) -> AsyncIterator[AsyncSession]:
    """AsyncSession on the test database. Commit explicitly; teardown rolls back."""
    async with test_database.sessionmaker() as session:
        try:
            yield session
        finally:
            await session.rollback()
