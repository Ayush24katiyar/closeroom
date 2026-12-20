# CloseRoom

CloseRoom is a client-document portal for 1–5 person bookkeeping and tax firms. The
firm builds a reusable checklist, sends each client a secure magic link, the client
uploads files without an account, and a dashboard shows who is blocking close — with
automated reminders and a complete audit log.

Pricing positioning: flat per-firm plans (Starter $29/mo, Studio $49/mo), unlimited
clients and requests, no per-client fees.

> Status: v1 is feature-complete on backend and frontend; Phase 4 adversarial review is
> pending. See `docs/PROJECT_PLAN.md`.

## Features

- **Firm auth & tenancy** — register a firm + owner account, login/logout, cookie
  session (`HttpOnly`, `SameSite=Lax`) or bearer token; every resource is firm-scoped.
- **Clients** — CRUD, search, archive/restore, delete guard when requests exist.
- **Checklist templates** — reusable ordered document checklists, archive/restore,
  item replacement on edit.
- **Document requests** — create from a template or custom items, due dates, send and
  re-send magic links (previous links are revoked), statuses `draft → sent →
  in_progress → complete`.
- **Public uploads (no account)** — magic-link page shows firm, request and checklist;
  clients upload PDF/images/office/text files up to 20 MiB; uploads are stored under a
  per-firm directory with random names.
- **Review workflow** — approve items or request changes with a note; the request
  completes automatically when all items are approved; firm downloads are forced
  attachments with `nosniff`.
- **Reminders** — before-due and overdue reminders are scheduled from the due date;
  manual reminders send immediately; a CLI job processes due reminders and queues email.
- **Close-blocking dashboard** — open/overdue requests, pending/awaiting-review items
  and per-request blocker rows with overdue days and completion percentage.
- **Audit log** — every meaningful action recorded with actor type (`user`, `client`,
  `system`), entity and optional details.
- **Email outbox** — magic-link and reminder emails are queued in `email_outbox`; no
  real SMTP transport in v1.
- **Marketing site & SEO** — Next.js marketing pages, blog, pricing, alternatives,
  JSON-LD structured data, sitemap, robots, `llms.txt`, Open Graph image and manifest.

## Tech stack

- **Backend** (`backend/`): Python 3.13, FastAPI, SQLAlchemy 2 (async) + asyncpg,
  PostgreSQL 16, Alembic, pydantic-settings, PyJWT, pwdlib (argon2), httpx/pytest, uv.
- **Frontend** (`frontend/`): Next.js 16 (App Router), React 19, TypeScript, Tailwind
  CSS v4, ESLint.
- **Database**: `postgres:16-alpine` container `closeroom-db` on `localhost:5434`
  (db / user / password: `closeroom`), managed by `docker-compose.yml`.

## Architecture

- **Backend (3 layers):** `app/api/` (routers, deps, cookies) → `app/services/`
  (business rules, no commits) → `app/repositories/` (all SQL). Supporting modules:
  `app/core/` (config, security, errors), `app/models/`, `app/schemas/`, `app/db/`,
  `app/jobs/`, `alembic/`. One transaction per request via `get_db` (commit on success,
  rollback on error).
- **Frontend (3 layers):** `src/app/` (routes, layouts, metadata) → `src/components/`
  (UI by domain) → `src/lib/` (typed API clients, SEO helpers, utilities). Components
  never call `fetch` directly.
- **Security:** passwords hashed with argon2, JWTs signed HS256, magic-link tokens
  stored only as SHA-256 hashes (unknown → 404, revoked/expired → 410), upload
  extension/size validation before writing, path-traversal-safe storage resolution,
  firm-scoped queries returning 404 across firms, audit trail for all key actions.

Read more: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md),
[`docs/API_CONTRACT.md`](docs/API_CONTRACT.md),
[`frontend/DESIGN_SYSTEM.md`](frontend/DESIGN_SYSTEM.md).

## Quick start

Prerequisites: Docker (for PostgreSQL), Python 3.13 + [uv](https://docs.astral.sh/uv/),
Node.js 20+ and npm.

### 1. Database

```powershell
# from the repository root
docker compose up -d db
```

### 2. Backend

```powershell
cd backend
uv sync
copy .env.example .env
# set a real SECRET_KEY in backend/.env, e.g.:
# python -c "import secrets; print(secrets.token_urlsafe(48))"
uv run alembic upgrade head
uv run fastapi dev --no-proxy-headers
```

The API runs at `http://localhost:8000` (OpenAPI docs at `/docs`). Check it with
`GET http://localhost:8000/api/v1/health` → `{"status":"ok"}`.

Run `fastapi dev`, `fastapi run` or uvicorn with `--no-proxy-headers` unless behind a
reverse proxy you control. This applies in production too (e.g.
`uv run fastapi run --no-proxy-headers`, or `uvicorn app.main:app --no-proxy-headers`),
because fastapi-cli/uvicorn default proxy headers ON and trust `127.0.0.1`, which
enables an `X-Forwarded-For` rate-limit bypass. If behind a trusted proxy, keep proxy
headers enabled and set `TRUSTED_PROXY_IPS` to the proxy's IP/CIDR (never trust all
with `*`).

Troubleshooting: if the app runs behind nginx/etc., configure the proxy to append the
real client address to `X-Forwarded-For` and make sure direct internet traffic cannot
reach the backend port.

### 3. Frontend

```powershell
cd frontend
npm install
copy .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Register a firm account, add a client and a template,
create a request, send it, and open the generated `/upload#<token>` link in a private
window.

### Demo accounts

Seed three pre-verified demo accounts (local/demo use only; they skip OTP). The seeder refuses to run unless `ENVIRONMENT` is development/test and never auto-verifies existing accounts.

```powershell
cd backend
uv run python -m app.seed_demo
```

| Email | Password | Firm |
|---|---|---|
| `demo@closeroom.test` | `DemoPass!2026` | Demo Books Studio |
| `demo2@closeroom.test` | `DemoPass!2026` | Northside Ledger Demo |
| `demo3@closeroom.test` | `DemoPass!2026` | Cedar Tax Demo |

## Environment variables

### Backend (`backend/.env`, see `backend/.env.example`)

| Variable | Default / example | Notes |
|---|---|---|
| `APP_NAME` | `CloseRoom API` | API title |
| `ENVIRONMENT` | `development` | Environment label; `production` disables `/docs`, `/redoc`, and `/openapi.json` |
| `DATABASE_URL` | `postgresql+asyncpg://closeroom:closeroom@localhost:5434/closeroom` | Async SQLAlchemy URL |
| `SECRET_KEY` | (required) | JWT signing key - random string, minimum 32 chars (placeholders are rejected) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `10080` | Session length (7 days) |
| `COOKIE_NAME` | `closeroom_session` | Session cookie name |
| `COOKIE_SECURE` | `true` | Must be `true` in production (set `false` only for local http dev) |
| `FRONTEND_URL` | `http://localhost:3000` | CORS origin + magic-link base URL |
| `UPLOAD_DIR` | `storage/uploads` | Relative paths resolve against `backend/` |
| `MAX_UPLOAD_BYTES` | `20971520` | 20 MiB per file |
| `ALLOWED_UPLOAD_EXTENSIONS` | `["pdf", "png", "jpg", "jpeg", "webp", "csv", "xlsx", "docx", "txt"]` | Extension allow-list |
| `UPLOAD_TOKEN_EXPIRE_HOURS` | `336` | Magic-link lifetime (14 days) |
| `REMINDER_DAYS_BEFORE` | `2` | Before-due reminder offset (days, 09:00 UTC) |
| `REMINDER_DAYS_OVERDUE` | `1` | Overdue reminder offset (days, 09:00 UTC) |
| `EMAIL_DNS_VALIDATION` | `true` | Check signup email domains have deliverable DNS records; fails open on DNS timeouts |
| `TRUSTED_PROXY_IPS` | (empty) | Comma-separated reverse proxy IPs/CIDRs allowed to supply `X-Forwarded-For`; empty trusts none; never `*` |
| `BILLING_ENABLED` | `false` | Server-side paywall switch; when `true`, private business routes require an active entitlement from verified Stripe webhooks |
| `STRIPE_WEBHOOK_SECRET` | (empty) | Stripe webhook signing secret (`whsec_...`); empty rejects all webhooks |
| `STRIPE_PRICE_PLAN_MAP` | (empty) | Server-side Stripe price-to-plan map, comma-separated `price_id:plan` (e.g. `price_abc:pro,price_def:team`) |
| `BILLING_PAST_DUE_GRACE_DAYS` | `3` | Days a `past_due` subscription keeps access before revocation |

### Frontend (`frontend/.env.local`, see `frontend/.env.example`)

| Variable | Default | Notes |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Backend origin; clients call `${NEXT_PUBLIC_API_URL}/api/v1` with credentials |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Public site origin for canonical URLs, sitemap, JSON-LD |
| `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` | off unless `1` | Shows the "Continue with Google" button; backend must also have Google OAuth credentials. Restart the dev server after changing |

## Deployment (Vercel + Render + Neon)

The browser talks only to the Vercel domain. Vercel rewrites `/api/:path*` to the
Render backend so the auth cookie stays first-party (`SameSite=lax`).

- **Vercel:** set `BACKEND_ORIGIN=https://<render-service>.onrender.com` (used by
  the rewrite in `frontend/next.config.ts`), `NEXT_PUBLIC_SITE_URL=https://<vercel-domain>`,
  and `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=0`. Leave `NEXT_PUBLIC_API_URL` unset so the
  app calls relative `/api/v1/...` paths through the rewrite.
- **Render:** deploy the web service from `render.yaml`
  (`python`, free plan, root `backend`). Set `DATABASE_URL` to the Neon connection
  string (used as-is; libpq `postgres://`/`postgresql://` URLs and `sslmode` are
  normalized automatically), `SECRET_KEY` to a random string of at least 32 chars,
  `FRONTEND_URL` to the Vercel production URL, and `BACKEND_URL` to the Render URL.
  Set `JOBS_TOKEN` if the hourly GitHub Actions job calls `/api/v1/jobs/run`.
- **Neon:** use the pooled or direct connection string as `DATABASE_URL`. Run
  migrations from `backend/` with `uv run alembic upgrade head` against that
  `DATABASE_URL` (for example with it exported in your shell).
- **Known gaps:** Render's free disk is ephemeral, so uploaded files under
  `storage/uploads` are lost on redeploy/restart; configure `BREVO_API_KEY`,
  `EMAIL_FROM_EMAIL` and `EMAIL_FROM_NAME` to send real email, otherwise sends stay
  a development stub.

## Tests & checks

```powershell
# backend tests (needs the database container running; uses throwaway test DBs)
cd backend
uv run pytest -q

# frontend lint, type-check and production build
cd frontend
npm run lint
npx tsc --noEmit
npm run build
```

## Reminder job

Reminders are queued in the database; run the CLI job to process due reminders (it
queues reminder emails in `email_outbox`, marks reminders `sent`, and writes audit
entries as `system`; cancelled ones are marked `cancelled`):

```powershell
cd backend
uv run python -m app.jobs.process_reminders
# prints {"sent": n, "cancelled": m}
```

Schedule it periodically (e.g. hourly) with Windows Task Scheduler or cron:

```cron
0 * * * * cd /path/to/backend && uv run python -m app.jobs.process_reminders
```

## Project structure

```
docker-compose.yml        PostgreSQL 16 (closeroom-db on 5434)
README.md
docs/
  API_CONTRACT.md         Endpoints, DTOs, status codes, enums, audit actions
  ARCHITECTURE.md         Backend layers, rules, schema, test infrastructure
  PROJECT_PLAN.md         Phases and checklists
backend/
  main.py                 Entrypoint so `uv run fastapi dev` finds `main:app`
  pyproject.toml, uv.lock, alembic.ini, .env.example
  alembic/                Async migrations (initial schema 611a68947281)
  app/
    main.py               App factory, CORS, exception handlers
    api/                  v1 router, deps, cookies, feature routers
    services/             Business logic (auth, clients, templates, requests, uploads, reminders...)
    repositories/         SQLAlchemy data access
    core/                 Config, security, errors
    db/                   Async engine, session, get_db
    models/               ORM models and enums
    schemas/              Pydantic v2 DTOs
    jobs/                 process_reminders CLI
  tests/                  pytest suite (foundation + every feature area)
frontend/
  README.md               Frontend guide
  DESIGN_SYSTEM.md        Tokens, primitives, data layer conventions
  next.config.ts          Security headers, poweredByHeader off
  src/
    app/                  App Router: marketing, auth, app shell, upload, SEO routes
    components/           UI by domain (ui, marketing, auth, app, dashboard, clients, templates, requests, upload, audit, seo)
    lib/                  API clients, auth helpers, SEO metadata/schema, utilities
    content/              Blog posts and marketing content
```

## License / status

Private project, no license file yet. v1 implementation and integration checks are
complete; Phase 4 adversarial review remains open.

## Background jobs, email and Google sign-in

Configure these backend env vars in `backend/.env` (see `backend/.env.example`):

- Email: SMTP (Brevo free SMTP: `SMTP_HOST=smtp-relay.brevo.com`, `SMTP_PORT=2525`,
  `SMTP_USERNAME`, `SMTP_PASSWORD`; Render blocks outbound 25/465/587, so 2525 is
  required there) or the Brevo HTTPS API fallback (`BREVO_API_KEY`),
  plus `EMAIL_FROM_EMAIL` (must be a verified Brevo sender) and `EMAIL_FROM_NAME`.
  When a real transport is configured, OTP verification and password-reset emails are
  sent immediately in the background; otherwise sends are a development stub: the
  recipient and subject are logged, the message is not sent, and the outbox row is
  marked sent.
- Google sign-in: disabled by default. It turns on only when the backend has
  `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `BACKEND_URL` AND the frontend has
  `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=1`. While disabled the button is hidden and the
  `/api/v1/auth/google/*` endpoints refuse (503 `google_not_configured`, or redirect to
  `/login?error=google` for the callback). Register the OAuth redirect URI
  `{BACKEND_URL}/api/v1/auth/google/callback`.
- Internal jobs: `JOBS_TOKEN`.

Run both jobs (due reminders, then pending outbox emails) manually from `backend/`:

```powershell
uv run python -m app.jobs.run_jobs
# prints {"reminders": {...}, "emails": {...}}
```

Or over HTTP with the shared token:

```bash
curl -X POST "$BACKEND_URL/api/v1/jobs/run" -H "X-Jobs-Token: $JOBS_TOKEN"
```

The scheduled GitHub Actions workflow (`.github/workflows/jobs.yml`) calls this
endpoint hourly. Configure repository secrets `BACKEND_URL` (e.g.
`https://api.example.com`) and `JOBS_TOKEN` (matching the backend env value).
