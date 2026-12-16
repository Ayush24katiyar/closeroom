# CloseRoom

A client-document portal for 1–5 person bookkeeping and tax firms. The firm builds a
document checklist, sends each client a magic link, the client uploads files without an
account, and a dashboard shows who is blocking close — with reminders and an audit log.

> Status: backend foundation in place; feature endpoints and the frontend are being
> added in parallel. See `docs/` for the plan. This README is finalized during
> integration.

## Stack

- **Backend** (`backend/`): Python 3.13, FastAPI, SQLAlchemy 2 (async) + asyncpg,
  PostgreSQL 16, Alembic, uv
- **Database**: `postgres:16-alpine` container `closeroom-db` on `localhost:5434`
  (db / user / password: `closeroom`)
- **Frontend** (`frontend/`): Next.js (added separately)

## Quick start (backend)

```powershell
# from the repository root
docker compose up -d db

cd backend
copy .env.example .env      # first time only; then set SECRET_KEY
uv sync
uv run alembic upgrade head
uv run fastapi dev          # http://localhost:8000  (API under /api/v1, docs at /docs)
```

Check it is alive: `GET http://localhost:8000/api/v1/health` → `{"status":"ok"}`.

Run the tests (needs the database container running):

```powershell
cd backend
uv run pytest -q
```

## Documentation

- [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) — HTTP endpoints, DTOs, status codes,
  enums, error format, audit actions
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — layers, rules, schema, testing, file
  ownership
- [`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md) — phases and checklists
