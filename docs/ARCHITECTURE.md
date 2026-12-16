# CloseRoom Architecture

CloseRoom is a client-document portal for 1–5 person bookkeeping/tax firms. The firm
creates a document request from a checklist, sends the client a magic link, and tracks
"who is blocking close" on a dashboard. Clients upload files without an account; the
firm reviews (approves / requests changes), and every important action lands in an
audit log.

Stack: Python 3.13, FastAPI, SQLAlchemy 2.x async + asyncpg, PostgreSQL 16, Alembic,
uv. Frontend (Next.js, owned by another builder) lives in `frontend/` and is not
touched by backend work.

```
docker-compose.yml      PostgreSQL 16 as container closeroom-db on localhost:5434
docs/                   API_CONTRACT.md, ARCHITECTURE.md, PROJECT_PLAN.md
backend/
  main.py               `from app.main import app` so `uv run fastapi dev` works
  app/
    api/                PRESENTATION LAYER
      deps.py           AuthContext + get_current_auth
      cookies.py        set_auth_cookie / clear_auth_cookie
      v1/router.py      api_router: health + includes feature routers
      v1/routers/       one module per feature area (placeholders in Phase 1)
    services/           BUSINESS LOGIC LAYER
      audit_service.py, token_service.py, upload_token_service.py,
      email_service.py, storage_service.py, reminder_service.py,
      request_serializer.py  (+ feature services added in Phase 2)
    repositories/       DATA ACCESS LAYER
      audit_repo.py, upload_token_repo.py, reminder_repo.py
      (+ feature repositories added in Phase 2)
    core/               config.py, security.py, errors.py  (supporting)
    db/                 base.py (DeclarativeBase), session.py (engine, get_db)
    models/             ORM models + enums.py + mixins.py  (supporting)
    schemas/            Pydantic v2 DTOs                    (supporting)
    jobs/               CLI jobs (Phase 2, builder E)
  alembic/              async Alembic env + versions/
  tests/                conftest.py fixtures + tests
```

## 1. The three layers

Request flow: **router → service → repository → database**.

### Presentation — `app/api/`

- Routers declare paths, dependencies, request/response schemas and HTTP status codes.
- Parse and validate input with the Pydantic schemas, instantiate repositories/services
  for the request using the request's `AsyncSession` (`session: AsyncSession = Depends(get_db)`)
  and the auth context (`auth: AuthContext = Depends(get_current_auth)`), call a service
  and return a DTO.
- Set/clear cookies, build `Response` objects, raise `AppError` subclasses.
- **No business logic, no SQLAlchemy queries.** The only session calls allowed here are
  passing the session into services/repositories. (Reading `auth.user.id` / `auth.firm.id`
  is fine.)
- `deps.py` and `cookies.py` are foundation-owned shared helpers.

### Business logic — `app/services/`

- Orchestrate: enforce state rules, compute values, call repositories and other services,
  raise domain errors from `app/core/errors.py`.
- **Never commit.** Call `await session.flush()` when generated IDs/timestamps are needed
  (e.g. to build a DTO or insert child rows). The `get_db` dependency commits on success
  and rolls back on exception — that is the single commit point for API requests. Code
  running outside a request (CLI jobs, tests) owns its own commit boundary.
- Services accept the `AsyncSession` explicitly (never create sessions/engines) so they
  are composable and testable.
- Pure helpers (no I/O) are welcome in services — e.g. `compute_reminder_schedule`,
  `request_serializer`.

### Data access — `app/repositories/`

- **Every SQLAlchemy query lives here** (`select`, `insert`, `update`, `delete`,
  `session.get`, `session.scalar`, ...). Each repository is a class taking the
  `AsyncSession` in `__init__` and exposing intention-revealing async methods.
- Repositories flush when they create rows so callers get IDs; they never commit and
  never contain business rules (e.g. "approved → complete" belongs in a service).
- Repositories return ORM objects/lists/counts; routers never see them directly.

### Supporting modules (not layers)

| Module | Purpose |
|---|---|
| `app/core/config.py` | `settings` (pydantic-settings, reads `backend/.env` regardless of cwd). `settings.upload_root` = absolute upload dir (relative `UPLOAD_DIR` resolves against `backend/`). |
| `app/core/security.py` | `normalize_email` (trim + lowercase), `hash_password`, `verify_password` (pwdlib argon2), `create_access_token`, `decode_access_token` (PyJWT HS256; claims `sub`, `firm`, `iat`, `exp`). |
| `app/core/errors.py` | `AppError` hierarchy + FastAPI exception handlers. Error body: `{"detail", "code", "errors"?}`. |
| `app/db/base.py`, `app/db/session.py` | Declarative base; async engine, sessionmaker, `get_db` (commit on success / rollback on exception). |
| `app/models/` | SQLAlchemy models, `enums.py` (`StrEnum`s), `mixins.py` (timestamps). |
| `app/schemas/` | Pydantic v2 DTOs; `from_attributes=True` on ORM-read models. |
| `app/jobs/` | CLI entrypoints (e.g. reminder processing). They create their own session, call services and commit. |
| `alembic/` | Async migrations; `env.py` reads `settings.database_url`. |

### Dependency rules

```
api  ──►  services  ──►  repositories  ──►  models / db
 │            │
 └────────────┴──►  schemas, core, (services may call services)
```

- `api` may import services, repositories (to instantiate), schemas, core, models, db.
- `services` may import repositories, other services, models, schemas, core. Services
  never import `app.api`.
- `repositories` may import models, db, core. Repositories never import services or api.
- `core`, `models`, `schemas` import neither `api` nor `services` nor `repositories`.

## 2. Cross-cutting rules

### Transactions
- `get_db` yields one session per request; commits after the response handler returns
  normally; rolls back on any exception. Services/repos must not call `commit()`.
- If a service writes a file to disk and the DB work can still fail, compensate on
  failure (see uploads: store file → flush row → on exception delete the file).

### Async ORM rules
- Relationships on models are declared with `lazy="raise"` on purpose: async sessions
  cannot lazy-load. Load what you need explicitly with `selectinload(...)` (preferred)
  or `joinedload(...)`. Accessing an unloaded relationship raises a clear error instead
  of a confusing `MissingGreenlet`.
- Common eager-load shapes:
  - `selectinload(DocumentRequest.client)`, `selectinload(DocumentRequest.items).selectinload(RequestItem.uploads)` → for `serialize_request(...)`.
  - `selectinload(ChecklistTemplate.items)` → for `TemplateOut`.
  - `ReminderRepository.list_due()` already loads `request → client, firm, items`.
- Python column defaults (`uuid.uuid4`, status defaults) are assigned at **flush** time.
  After `session.add(obj)`, `obj.id` is `None` until `await session.flush()`.
- JSON columns: `AuditLog.details` is JSONB (`dict | None`).

### Tenancy & visibility
- Every firm-scoped table carries an indexed `firm_id`. Repository queries used by
  authenticated endpoints must filter by `firm_id` from `auth.firm.id`.
- Cross-firm access → `NotFoundError` (404), not 403.
- Public (magic-link) access is only through `upload_tokens`; the token identifies the
  request, client and firm. Never expose upload token hashes or other clients' data.

### Errors
- Raise `NotFoundError`, `ConflictError`, `UnauthorizedError`, `ForbiddenError`,
  `GoneError`, `FileTooLargeError`, `UnsupportedFileTypeError`, or
  `AppError(message, status_code=422, code="validation_error")` for domain
  preconditions on payloads. Handlers in `app/core/errors.py` render the body; the
  default messages are fine to override with clearer human text.

### Security
- Passwords: argon2 via `hash_password` / `verify_password`; account emails are
  normalized with `normalize_email()` (trimmed + lowercased) on register, login lookup
  and storage so email uniqueness and login are truly case-insensitive.
- Sessions: JWT in `closeroom_session` cookie (`HttpOnly`, `SameSite=Lax`,
  `Secure` per `COOKIE_SECURE`, `Path=/`, `Max-Age` = expire minutes) or
  `Authorization: Bearer`. `get_current_auth` checks the cookie first, verifies the
  signature/expiry, then loads the user and firm with `session.get` and verifies the
  user still belongs to the token's firm.
- Upload tokens: 256-bit `secrets.token_urlsafe(32)` raw value, only SHA-256 stored
  (`token_hash` unique). Unknown → 404; revoked or expired → 410. Each send/re-send
  revokes prior tokens for the request; reminders issue fresh tokens without revoking.
- Uploads: extension allow-list (`ALLOWED_UPLOAD_EXTENSIONS`) then size limit
  (`MAX_UPLOAD_BYTES`, 20 MiB) before writing; files stored under
  `upload_root/<firm_id>/<uuid4hex>.<ext>` with random names; `storage_path` is
  relative, POSIX-style; `resolve_stored_path` rejects traversal; downloads are always
  `Content-Disposition: attachment` with `X-Content-Type-Options: nosniff`.

### Time
- All timestamps are timezone-aware UTC (`DateTime(timezone=True)`, server default
  `now()`). Date-only fields (`due_date`) are calendar dates; "today" = current UTC date.
- Reminder times are 09:00 UTC on the computed day (`due_date ± offset days`). Only
  future entries are scheduled.

### Emails
- Never send directly. Queue rows in `email_outbox` through `email_service`
  (`queue_email`, `send_magic_link_email`, `send_reminder_email`); plain-text bodies.
- `send_magic_link_email` and `send_reminder_email` require keyword-only `firm_id`
  and `related_id` (plus optional `related_type`, default `"document_request"`) so
  outbox rows are never orphaned. Callers pass
  `firm_id=request.firm_id, related_id=request.id`.

### Configuration
- Everything lives in `app/core/config.py` (`settings`). `.env` is not committed;
  `.env.example` documents keys. `settings.upload_root` resolves relative `UPLOAD_DIR`
  against `backend/`, not cwd.

## 3. Database schema (initial migration `611a68947281`)

| Table | Notes |
|---|---|
| `firms` | id, name, timestamps |
| `users` | firm_id → firms CASCADE (idx), email unique (lowercased), password_hash, full_name, role default `owner`, timestamps |
| `clients` | firm_id → firms CASCADE (idx), name, contact_name?, contact_email?, notes?, status default `active` [active\|archived], timestamps |
| `checklist_templates` | firm_id → firms CASCADE (idx), name, description?, is_archived default false, timestamps |
| `template_items` | template_id → checklist_templates CASCADE (idx), label, description?, position default 0, required default true |
| `document_requests` | firm_id → firms CASCADE (idx), client_id → clients RESTRICT (idx), template_id → checklist_templates SET NULL (idx), title, period_label?, due_date?, status default `draft` [draft\|sent\|in_progress\|complete\|cancelled], sent_at?, completed_at?, timestamps |
| `request_items` | request_id → document_requests CASCADE (idx), label, description?, position default 0, required default true, status default `pending` [pending\|uploaded\|approved\|changes_requested], review_note?, uploaded_at?, approved_at? |
| `uploads` | firm_id / client_id / request_id / request_item_id (→ request_items CASCADE, idx), original_filename, stored_name, storage_path, content_type?, size_bytes BIGINT, sha256, uploader_name?, created_at |
| `upload_tokens` | firm_id, client_id, request_id → document_requests CASCADE (idx), token_hash unique (idx), expires_at, revoked_at?, last_used_at?, created_at |
| `reminders` | firm_id (idx), request_id → document_requests CASCADE (idx), channel default `email`, recipient_email, kind [before_due\|overdue\|manual], scheduled_for, status default `scheduled` [scheduled\|sent\|failed\|cancelled], sent_at?, error?, created_at |
| `email_outbox` | firm_id? → firms SET NULL (idx), to_email, subject, body, kind, related_type?, related_id?, created_at, sent_at? |
| `audit_logs` | firm_id (idx, no FK), actor_user_id? → users SET NULL, actor_type default `user` [user\|client\|system], action, entity_type, entity_id?, details JSONB?, created_at |

## 4. Testing

- `backend/tests/conftest.py` provides:
  - `test_database` (session-scoped): creates a uniquely named database
    `closeroom_test_<8 hex>` on the PostgreSQL server from `settings.database_url`
    (`CREATE DATABASE` via asyncpg on the `postgres` DB), builds the schema with
    `Base.metadata.create_all`, and drops it `WITH (FORCE)` at teardown. Concurrent
    pytest runs from different builders never collide. Exposes `.engine`,
    `.sessionmaker`, `.url`, `.name`.
  - `api_client`: `httpx.AsyncClient(transport=ASGITransport(app=app), base_url="http://test/api/v1")`
    with `get_db` overridden to yield sessions on the test database (same
    commit-on-success / rollback-on-exception semantics).
  - `db_session`: `AsyncSession` on the test database for arranging/asserting rows.
  - `clean_database` (autouse, function-scoped): truncates every ORM table
    (`RESTART IDENTITY CASCADE`) after each test, even when the test fails, so every
    test starts with an empty database.
- All async fixtures and tests share one **session-scoped event loop**
  (`asyncio_mode = "auto"`, `asyncio_default_fixture_loop_scope = "session"`,
  `asyncio_default_test_loop_scope = "session"` in `pyproject.toml`). No extra event
  loops; no `asyncio.run` inside tests.
- The database is wiped after every test within a session. Tests should still use
  unique data (e.g. names with `uuid.uuid4().hex`) but can safely assert exact
  totals/list contents because no rows leak from earlier tests.
- Storage tests monkeypatch `settings.upload_dir` to `tmp_path` (see `upload_root`
  fixture in `tests/test_foundation.py`); never write into `backend/storage/` from tests.
- Run from `backend/`: `uv run pytest -q`.
- Note: `alembic upgrade head` must have been applied to the dev DB; test databases are
  built from `Base.metadata`, not from migrations.

## 5. Phase 2 file ownership (planned)

Parallel feature builders must only modify the files they own; placeholders listed
below are replaced wholesale. **Foundation-owned files are read-only in Phase 2** — if a
shared file needs a change, report it for Phase 3 integration.

| Builder | Scope | Replaces (placeholders) | Adds | Tests to add |
|---|---|---|---|---|
| **A** | Auth & firm (register/login/logout/me, session cookie) | `app/api/v1/routers/auth.py` | `app/repositories/user_repo.py`, `app/repositories/firm_repo.py`, `app/services/auth_service.py` | `tests/test_auth.py` |
| **B** | Clients & checklist templates | `app/api/v1/routers/clients.py`, `app/api/v1/routers/templates.py` | `app/repositories/client_repo.py`, `app/repositories/template_repo.py`, `app/services/client_service.py`, `app/services/template_service.py` | `tests/test_clients.py`, `tests/test_templates.py` |
| **C** | Document requests, send flow, item review, reminders API | `app/api/v1/routers/requests.py` | `app/repositories/request_repo.py`, `app/services/request_service.py` | `tests/test_requests.py`, `tests/test_reminders_api.py` |
| **D** | Public magic-link uploads, upload download/delete | `app/api/v1/routers/public_uploads.py`, `app/api/v1/routers/uploads.py` | `app/repositories/upload_repo.py`, `app/services/upload_service.py`, `app/services/public_upload_service.py` | `tests/test_public_uploads.py`, `tests/test_uploads.py` |
| **E** | Dashboard, audit API, reminder CLI job | `app/api/v1/routers/dashboard.py`, `app/api/v1/routers/audit.py` | `app/repositories/dashboard_repo.py`, `app/services/dashboard_service.py`, `app/jobs/__init__.py`, `app/jobs/process_reminders.py`, `tests/test_dashboard.py`, `tests/test_audit_api.py`, `tests/test_jobs.py` | |

**Foundation-owned (do not edit in Phase 2):** `backend/main.py`, `backend/pyproject.toml`,
`backend/alembic.ini`, `backend/alembic/**`, `app/main.py`, `app/core/**`, `app/db/**`,
`app/models/**`, `app/schemas/**`, `app/api/deps.py`, `app/api/cookies.py`,
`app/api/v1/router.py`, `app/services/{__init__,audit_service,token_service,upload_token_service,email_service,storage_service,reminder_service,request_serializer}.py`,
`app/repositories/{__init__,audit_repo,upload_token_repo,reminder_repo}.py`,
`tests/conftest.py`, `tests/test_foundation.py`, root docker/README/docs files.

Notes for builders:
- Routers already define their `prefix` and `tags`; add routes with paths relative to the
  prefix (see `docs/API_CONTRACT.md` §3 for the exact paths, status codes and rules).
- Reuse shared services instead of re-implementing: `record_audit`, `issue_upload_token`
  / `resolve_active_token`, `send_magic_link_email` / `send_reminder_email` /
  `queue_email`, `store_upload` / `delete_stored_file` / `resolve_stored_path`,
  `schedule_request_reminders` / `cancel_request_reminders` / `send_reminder_now` /
  `process_due_reminders` / `compute_reminder_schedule`, `serialize_request` /
  `serialize_item` / `compute_progress`, `set_auth_cookie` / `clear_auth_cookie`.
- New tests go in new files under `tests/` using the existing fixtures; the autouse
  `clean_database` fixture wipes all tables after each test, so each test starts from
  an empty database and exact totals are safe to assert.
- If you believe a foundation file has a bug or is missing something, do not edit it:
  work around it in your own files and flag it in your report for Phase 3.
