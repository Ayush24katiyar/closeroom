# CloseRoom API Contract — v1

Authoritative DTO definitions live in `backend/app/schemas/*.py`; this document describes
the HTTP surface, semantics, status codes and enums that the backend feature builders
implement and the frontend consumes. Base URL in development: `http://localhost:8000`.

All endpoints below are relative to **`/api/v1`** (e.g. `GET /api/v1/health`).

---

## 1. Conventions

| Topic | Rule |
|---|---|
| Content type | JSON (`application/json`) except file upload (`multipart/form-data`) and file download (binary stream). |
| IDs | UUID strings. |
| Timestamps | ISO-8601 with UTC offset, e.g. `2026-12-16T09:00:00+00:00`. All server times are UTC. |
| Dates | `YYYY-MM-DD` (calendar dates, no timezone). "Today" means the current UTC date. |
| Pagination | `limit` integer `1–200` (default `50`), `offset` integer `>= 0` (default `0`). Out-of-range → `422 validation_error`. List responses carry `total` = number of matching rows before pagination. |
| Partial updates | `PATCH` bodies apply only the fields present in the payload. `null` clears a nullable field. |
| Tenancy | Every authenticated endpoint is scoped to the caller's firm (`auth.firm.id`). Resources owned by another firm are reported as `404 not_found` — never `403` — so their existence is not leaked. |
| Emails | Addresses are matched case-insensitively: user account emails use `normalize_email()` from `app.core.security` (trimmed + lowercased) for register, login lookup and storage; client `contact_email` is stored as submitted (validated by Pydantic `EmailStr`). |

### 1.1 Authentication

Two equivalent transports:

1. **Session cookie** `closeroom_session` — set by `POST /auth/register`, `POST /auth/login` and `POST /auth/password/change` (reissue after a reauth/password change), cleared by `POST /auth/logout`. Attributes: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` only when `COOKIE_SECURE=true`, `Max-Age = ACCESS_TOKEN_EXPIRE_MINUTES * 60` (default 604800 s = 7 days). `GET /auth/me` does not set a cookie.
2. **Bearer header** — `Authorization: Bearer <access_token>` (the token returned inside the cookie; useful for scripts/tests).

Cookie wins when both are present. Tokens are JWTs (HS256, `SECRET_KEY`) with claims `sub` (user id), `firm` (firm id), `ver` (user `token_version`), `iat`, `exp`. Logout increments `token_version`, invalidating all existing tokens for that user.

The frontend must call the API with credentials enabled (`fetch(..., {credentials: "include"})`); CORS allows `FRONTEND_URL` (default `http://localhost:3000`) and `http://127.0.0.1:3000` with credentials.

Authenticated routers use `AuthContext` from `app/api/deps.py` (`auth.user` is the `User` row, `auth.firm` the `Firm` row). Private business routes are gated by `require_entitlement("core")`, which depends on `get_verified_auth`: an authenticated user whose `email_verified_at` is null receives `403 email_not_verified`; when `BILLING_ENABLED=true`, a firm without an active entitlement receives `402 entitlement_required`.

### 1.2 Error format

Every error response has this body:

```json
{ "detail": "Human readable message.", "code": "not_found", "errors": { "...": "optional details" } }
```

`errors` is present only when details exist. Validation errors (`422`) put a list of
`{ "type", "loc", "msg" }` objects in `errors`.

| HTTP | `code` | Raised by | Meaning |
|---|---|---|---|
| 400 | `bad_request` | `AppError` | Generic domain error. |
| 400 | `invalid_file_type` | `InvalidFileTypeError` | Upload extension not in `ALLOWED_UPLOAD_EXTENSIONS`, contents unverifiable, or contents do not match the extension. |
| 400 | `invalid_code` | `AppError` | Verification / reauth / reset code is invalid, expired, consumed or locked out. |
| 401 | `unauthorized` | `UnauthorizedError` | Missing, invalid or expired session; bad login credentials. |
| 402 | `entitlement_required` | `require_entitlement` | Billing is enabled and the firm has no active subscription entitlement. |
| 403 | `forbidden` | `ForbiddenError` | Authenticated but not permitted. |
| 403 | `email_not_verified` | `get_verified_auth` | Authenticated user has not verified their email address. |
| 404 | `not_found` | `NotFoundError` | Missing resource in the caller's firm; unknown/blank or closed upload link; missing template/client referenced in a body. |
| 409 | `conflict` | `ConflictError` | State conflict: duplicate email, invalid status transition, client still has requests. |
| 410 | `gone` | `GoneError` | Upload token expired or revoked. |
| 413 | `file_too_large` | `FileTooLargeError` | Upload larger than `MAX_UPLOAD_BYTES` (20 MiB default). |
| 422 | `validation_error` | FastAPI validation or `AppError(..., status_code=422, code="validation_error")` | Invalid request body/query/path, or a domain precondition on the payload (e.g. "Client has no contact email."). |

Feature builders raise `AppError` subclasses from `app.core.errors`; the handler in
`app/core/errors.py` renders them. Domain preconditions that are not one of the listed
classes use `raise AppError("message", status_code=422, code="validation_error")`.

### 1.3 Enums

| Enum (`app/models/enums.py`) | Allowed values |
|---|---|
| `UserRole` | `owner` |
| `ClientStatus` | `active`, `archived` |
| `RequestStatus` | `draft`, `sent`, `in_progress`, `complete`, `cancelled` |
| `RequestItemStatus` | `pending`, `uploaded`, `approved`, `changes_requested` |
| `ReminderKind` | `before_due`, `overdue`, `manual` |
| `ReminderStatus` | `scheduled`, `sent`, `failed`, `cancelled` |
| `AuditActorType` | `user`, `client`, `system` |
| Email `kind` (free string, canonical values) | `magic_link`, `before_due`, `overdue`, `manual` |

Derived sets exported by `app/models/enums.py`:

- `OPEN_REQUEST_STATUSES = {"sent", "in_progress"}`
- `OUTSTANDING_ITEM_STATUSES = {"pending", "changes_requested"}` ("still with the client")
- `CLOSED_REQUEST_STATUSES = {"complete", "cancelled"}`

### 1.4 Request status lifecycle

```
draft --send--> sent --first upload--> in_progress --all items approved--> complete
                   |                       |
                   +------ re-send --------+  (stays sent / in_progress)

changes_requested on an approved item: complete -> in_progress (item reopened)
delete: only allowed while draft
cancel: "cancelled" is a valid status value; no v1 endpoint sets it (reserved)
```

---

## 2. DTO shapes

Mirrors `app/schemas/`. Field names are exact JSON keys. `?` marks nullable fields.

### Auth (`app/schemas/auth.py`)
| DTO | Fields |
|---|---|
| `RegisterRequest` | `firm_name` (1–200), `full_name` (1–200), `email` (email), `password` (8–128) |
| `LoginRequest` | `email` (email), `password` (non-empty) |
| `UserOut` | `id`, `email`, `full_name`, `role`, `firm_id`, `email_verified`, `has_password`, `google_connected` |
| `FirmOut` | `id`, `name` |
| `AuthResponse` | `user: UserOut`, `firm: FirmOut` |
| `UpdateProfileRequest` | `full_name` (1–200) |
| `ChangePasswordRequest` | `current_password` (default `""`), `new_password` (8–128), `code` (default `""`) |
| `ForgotPasswordRequest` | `email` (email) |
| `ResetPasswordRequest` | `email` (email), `code`, `new_password` (8–128) |
| `RequestEmailChangeRequest` | `new_email` (email), `current_password` (default `""`), `code` (default `""`) |
| `ConfirmCodeRequest` | `code` |

### Clients (`app/schemas/client.py`)
| DTO | Fields |
|---|---|
| `ClientCreate` | `name` (1–200), `contact_name?` (≤200), `contact_email?` (email), `notes?` |
| `ClientUpdate` | all optional: `name` (1–200), `contact_name?`, `contact_email?`, `notes?`, `status` (`ClientStatus`) |
| `ClientOut` | `id`, `firm_id`, `name`, `contact_name?`, `contact_email?`, `notes?`, `status`, `created_at`, `updated_at` |
| `ClientList` | `items: ClientOut[]`, `total` |

### Templates (`app/schemas/template.py`)
| DTO | Fields |
|---|---|
| `TemplateItemIn` | `label` (1–200), `description?`, `required` (default `true`) |
| `TemplateCreate` | `name` (1–200), `description?`, `items: TemplateItemIn[]` (min 1) |
| `TemplateUpdate` | all optional: `name`, `description?`, `items: TemplateItemIn[]?` |
| `TemplateItemOut` | `id`, `label`, `description?`, `position`, `required` |
| `TemplateOut` | `id`, `firm_id`, `name`, `description?`, `is_archived`, `items: TemplateItemOut[]`, `created_at`, `updated_at` |
| `TemplateList` | `items: TemplateOut[]`, `total` |

### Requests (`app/schemas/request.py`)
| DTO | Fields |
|---|---|
| `RequestItemIn` | `label` (1–200), `description?`, `required` (default `true`) |
| `RequestCreate` | `client_id`, `template_id?`, `title` (1–200), `period_label?` (≤100), `due_date?` (date), `items?: RequestItemIn[]` |
| `RequestUpdate` | all optional: `title` (1–200), `period_label?` (≤100), `due_date?` |
| `RequestItemOut` | `id`, `label`, `description?`, `position`, `required`, `status`, `review_note?`, `uploaded_at?`, `approved_at?`, `uploads: UploadOut[]` |
| `RequestProgress` | `total`, `approved`, `uploaded`, `pending`, `changes_requested` (counts of items by status; `total` = all items) |
| `RequestOut` | `id`, `firm_id`, `client_id`, `client_name`, `template_id?`, `title`, `period_label?`, `due_date?`, `status`, `sent_at?`, `completed_at?`, `created_at`, `updated_at`, `items: RequestItemOut[]`, `progress: RequestProgress` |
| `RequestList` | `items: RequestOut[]`, `total` |
| `SendRequestResponse` | `request: RequestOut`, `upload_url`, `expires_at` |
| `RequestChangesRequest` | `note?: string \| null` |

`RequestOut.client_name` comes from the client; `RequestOut.items` are ordered by `position` asc; each item's `uploads` are ordered by `created_at` asc. Use `app/services/request_serializer.py` (`serialize_request`, `serialize_item`, `compute_progress`) to build these consistently.

### Uploads (`app/schemas/upload.py`)
| DTO | Fields |
|---|---|
| `UploadOut` | `id`, `request_item_id`, `request_id`, `original_filename`, `content_type?`, `size_bytes`, `uploader_name?`, `created_at` |
| `PublicUploadItemOut` | `id`, `label`, `description?`, `required`, `status`, `review_note?`, `uploads: UploadOut[]` |
| `PublicUploadPageOut` | `firm_name`, `client_name`, `request_title`, `period_label?`, `due_date?`, `expires_at`, `is_expired`, `can_upload`, `request_status`, `items: PublicUploadItemOut[]` |

### Dashboard (`app/schemas/dashboard.py`)
| DTO | Fields |
|---|---|
| `DashboardTotals` | `active_clients`, `open_requests`, `overdue_requests`, `pending_items`, `awaiting_review_items` |
| `CloseBlockerItem` | `request_id`, `request_title`, `client_id`, `client_name`, `period_label?`, `due_date?`, `days_overdue`, `pending_items`, `uploaded_items`, `approved_items`, `total_items`, `completion_pct` |
| `DashboardSummary` | `totals: DashboardTotals`, `blockers: CloseBlockerItem[]` |

### Audit & reminders
| DTO | Fields |
|---|---|
| `AuditLogOut` | `id`, `firm_id`, `actor_user_id?`, `actor_type`, `action`, `entity_type`, `entity_id?`, `details?` (JSON object), `created_at` |
| `AuditList` | `items: AuditLogOut[]`, `total` |
| `ReminderOut` | `id`, `request_id`, `kind`, `recipient_email`, `scheduled_for`, `status`, `sent_at?` |

---

## 3. Endpoints

Legend: **Auth** = `closeroom_session` cookie or bearer token required. Owner in
parentheses = Phase 2 feature builder responsible (see `docs/ARCHITECTURE.md`).

### 3.1 Health (foundation)

| Method | Path | Auth | Response |
|---|---|---|---|
| GET | `/health` | no | `200 {"status": "ok"}` |

The same health check is also served at the API root `GET /health` (outside `/api/v1`, for probes).

### 3.2 Auth (builder A — router prefix `/auth`)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| POST | `/auth/register` | no | `RegisterRequest` | `201 AuthResponse` + `Set-Cookie` | `409 conflict` email already registered; `422`; `429 rate_limited` |
| POST | `/auth/login` | no | `LoginRequest` | `200 AuthResponse` + `Set-Cookie` | `401 unauthorized` (unknown email or wrong password; detail `"Invalid email or password."`); `422`; `429 rate_limited` |
| POST | `/auth/logout` | no (idempotent) | — | `204` + cookie cleared | — |
| GET | `/auth/me` | yes | — | `200 AuthResponse` (no `Set-Cookie`) | `401` |
| PATCH | `/auth/me` | yes | `UpdateProfileRequest` | `200 AuthResponse` | `401`, `422` |
| POST | `/auth/password/change` | yes | `ChangePasswordRequest` | `204` + `Set-Cookie` | `400 invalid_password` / `400 invalid_code`; `422` |
| POST | `/auth/password/forgot` | no | `ForgotPasswordRequest` | `204` (always, even unknown email) | `422`, `429 rate_limited` |
| POST | `/auth/password/reset` | no | `ResetPasswordRequest` | `204` | `400 invalid_code`; `422`, `429 rate_limited` |
| POST | `/auth/email/request` | yes | `RequestEmailChangeRequest` | `204` | `400 invalid_password` / `400 invalid_code`; `409 conflict`; `422`; `429 rate_limited` |
| POST | `/auth/email/confirm` | yes | `ConfirmCodeRequest` | `200 AuthResponse` | `400 invalid_code`; `422`, `429 rate_limited` |
| POST | `/auth/reauth/request` | verified | — | `204` | `403 email_not_verified`; `429 rate_limited` |
| POST | `/auth/email/verify/request` | yes | — | `204` | `409 conflict` if already verified; `429 rate_limited` |
| POST | `/auth/email/verify/confirm` | yes | `ConfirmCodeRequest` | `200 AuthResponse` | `400 invalid_code`; `422`, `429 rate_limited` |

Rules:
- Register creates the firm (`Firm.name = firm_name`) and the first user (`role = "owner"`, `email` stored via `normalize_email()`, argon2 password hash) together and queues a 6-digit verification code (`kind = "verify_email"`). Email uniqueness is global (case-insensitive); duplicate → `409 conflict` (`code: "conflict"`). Signup email domains are DNS-checked unless `EMAIL_DNS_VALIDATION=false`.
- Login lookup must apply `normalize_email()` to the submitted email before querying users. Unverified users can log in and call `/auth/me` but business routes return `403 email_not_verified` until they confirm via `/auth/email/verify/confirm`.
- `UserOut.email` is always lowercase. `AuthResponse.firm` is the user's firm.
- Register / login / password change issue the cookie with `set_auth_cookie(response, token)` from `app/api/cookies.py`; the token is `create_access_token(user.id, firm.id, token_version=user.token_version)`. `GET /auth/me` never sets a cookie. Logout bumps `token_version` and uses `clear_auth_cookie(response)`.
- Verification/reauth/reset codes are 6 digits, stored hashed, expire after 10 minutes, allow 5 failed attempts, and enforce a 60 second resend cooldown (`429 rate_limited`).
- Audit: `user.registered` (see §4).

### 3.3 Clients (builder B — router prefix `/clients`)

All require auth and are firm-scoped.

| Method | Path | Request | Success | Errors |
|---|---|---|---|---|
| GET | `/clients` | query `status?` (`active`\|`archived`), `search?`, `limit`, `offset` | `200 ClientList` | `422` |
| POST | `/clients` | `ClientCreate` | `201 ClientOut` | `422` |
| GET | `/clients/{client_id}` | — | `200 ClientOut` | `404` |
| PATCH | `/clients/{client_id}` | `ClientUpdate` | `200 ClientOut` | `404`, `422` |
| DELETE | `/clients/{client_id}` | — | `204` (empty body) | `404`, `409 conflict` if the client has any document requests |

Rules:
- New clients get `status = "active"`. `status` can only be `active` or `archived` (422 otherwise).
- `GET /clients`: omit `status` to return both. `search` is a case-insensitive substring match over `name`, `contact_name`, `contact_email`. Order: `lower(name)` asc, `created_at` asc.
- `PATCH`: only provided fields change; `null` clears `contact_name` / `contact_email` / `notes`; `name: null` and `status: null` are ignored (no change). A status change is audited as `client.archived` / `client.restored`; any other applied change as `client.updated`.
- `DELETE` relies on the `RESTRICT` FK from `document_requests.client_id`; a client with requests cannot be deleted → `409 conflict` (archive instead).
- Audit: `client.created`, `client.updated`, `client.archived`, `client.restored`, `client.deleted`.

### 3.4 Templates (builder B — router prefix `/templates`)

All require auth and are firm-scoped.

| Method | Path | Request | Success | Errors |
|---|---|---|---|---|
| GET | `/templates` | query `include_archived?` (bool, default `false`), `limit`, `offset` | `200 TemplateList` | `422` |
| POST | `/templates` | `TemplateCreate` | `201 TemplateOut` | `422` |
| GET | `/templates/{template_id}` | — | `200 TemplateOut` | `404` |
| PATCH | `/templates/{template_id}` | `TemplateUpdate` | `200 TemplateOut` | `404`, `422` |
| POST | `/templates/{template_id}/archive` | — | `200 TemplateOut` (`is_archived: true`, idempotent) | `404` |
| POST | `/templates/{template_id}/restore` | — | `200 TemplateOut` (`is_archived: false`, idempotent) | `404` |
| DELETE | `/templates/{template_id}` | — | `204` | `404` |

Rules:
- `position` is the 0-based index in the submitted `items` array. `required` defaults to `true`.
- `TemplateOut.items` ordered by `position` asc (load with `selectinload(ChecklistTemplate.items)`).
- `PATCH` with `items` provided (non-null) replaces the full item set (old item rows are deleted, new ones created, positions re-assigned; empty list → `422 validation_error`). Requests created earlier keep their own copied items.
- Order for `GET /templates`: `lower(name)` asc, `created_at` asc. `total` respects the archive filter.
- `DELETE` is allowed for archived or active templates; `document_requests.template_id` is set to `NULL` by the FK. Audit before delete.
- Audit: `template.created`, `template.updated`, `template.archived`, `template.restored`, `template.deleted`.

### 3.5 Requests & reminders (builder C — router prefix `/requests`)

All require auth and are firm-scoped. Every endpoint returning a request returns a full
`RequestOut` (items with uploads, progress, client_name).

| Method | Path | Request | Success | Errors |
|---|---|---|---|---|
| GET | `/requests` | query `client_id?`, `status?`, `limit`, `offset` | `200 RequestList` | `422` |
| POST | `/requests` | `RequestCreate` | `201 RequestOut` | `404` (client / template), `422` |
| GET | `/requests/{request_id}` | — | `200 RequestOut` | `404` |
| PATCH | `/requests/{request_id}` | `RequestUpdate` | `200 RequestOut` | `404`, `409`, `422` |
| DELETE | `/requests/{request_id}` | — | `204` | `404`, `409` |
| POST | `/requests/{request_id}/send` | — (no body) | `200 SendRequestResponse` | `404`, `409`, `422` |
| POST | `/requests/{request_id}/items/{item_id}/approve` | — (no body) | `200 RequestOut` | `404`, `409` |
| POST | `/requests/{request_id}/items/{item_id}/request-changes` | `RequestChangesRequest?` (body optional) | `200 RequestOut` | `404`, `409`, `422` |
| POST | `/requests/{request_id}/reminders` | — (no body) | `201 ReminderOut` | `404`, `409`, `422` |
| GET | `/requests/{request_id}/reminders` | — | `200 ReminderOut[]` (bare array, ordered `scheduled_for` asc, `created_at` asc) | `404` |

**GET /requests** — order `created_at` desc (newest first; tie-break `id`). Filters AND together.

**POST /requests** — new request starts as `status = "draft"`, `sent_at = null`, `completed_at = null`.
- `client_id` must be a client of the caller's firm → else `404 not_found`.
- `template_id`, when provided, must be a template of the caller's firm → else `404 not_found`.
- Item source: non-empty `items` array → those items; otherwise `template_id` → a copy of the template's items (label, description, position, required; item status `pending`); otherwise (neither `items` nor `template_id`) → `422 validation_error`; explicit empty `items: []` with no template → `422 validation_error`.
- `position` = 0-based index. `RequestOut.progress` on a fresh request has `total = pending = len(items)`.

**PATCH /requests/{request_id}** — `409 conflict` when the request is `complete` or `cancelled`. Only provided fields change (`null` clears `period_label` / `due_date`). If `due_date` changes while the request is `sent` or `in_progress` and the client has a `contact_email`: cancel still-scheduled reminders and reschedule from the new due date (`schedule_request_reminders`).

**DELETE /requests/{request_id}** — allowed only while `status == "draft"`, otherwise `409 conflict`. Cascades to request items, uploads (also delete stored files via `delete_stored_file` for each upload), upload tokens, reminders.

**POST /requests/{request_id}/send** — sends (or re-sends) the magic link:
- `409 conflict` when `status` is `complete` or `cancelled`.
- `422 validation_error` when the request has no items, or the client has no `contact_email` ("Client has no contact email.").
- On first send (`draft`): `status = "sent"`, `sent_at = now`, `completed_at = null`. On re-send (`sent` / `in_progress`): status unchanged, original `sent_at` kept.
- Token: revoke all active tokens for the request (`revoked_at = now`), then issue a fresh one via `upload_token_service.issue_upload_token` (expires `now + UPLOAD_TOKEN_EXPIRE_HOURS`, default 336 h = 14 days). So only the newest link works after a re-send.
- Email: `send_magic_link_email(...)` with `firm_id=request.firm_id, related_id=request.id` (and optional `related_type`, default `"document_request"`) → outbox row `kind = "magic_link"`, `firm_id = request.firm_id`, `related_type = "document_request"`, `related_id = request.id`, `to_email = client.contact_email`, `outstanding_count` = number of items with status `pending` or `changes_requested`.
- Reminders: `schedule_request_reminders(session, request=request, recipient_email=client.contact_email)` — cancels previously scheduled ones and creates future ones from `due_date` (`before_due` at `due_date − REMINDER_DAYS_BEFORE` days 09:00 UTC; `overdue` at `due_date + REMINDER_DAYS_OVERDUE` days 09:00 UTC; only entries still in the future; none when `due_date` is null).
- Audit `request.sent`. Respond `{request, upload_url, expires_at}` where `upload_url = "{FRONTEND_URL}/upload#{raw_token}"`.

**POST /requests/{request_id}/items/{item_id}/approve**
- `item_id` must be an item of this request → else `404`.
- Request in `draft` or `cancelled` → `409 conflict`. Item status must be `uploaded` → else `409 conflict`.
- Sets item `status = "approved"`, `approved_at = now`. `review_note` is left as-is.
- When every item of the request is `approved`: request `status = "complete"`, `completed_at = now`, cancel still-scheduled reminders, and audit `request.completed` (in addition to `request_item.approved`).
- Audit `request_item.approved`.

**POST /requests/{request_id}/items/{item_id}/request-changes**
- Request in `draft` or `cancelled` → `409 conflict`. Item status must be `uploaded` or `approved` → else `409 conflict`.
- Sets item `status = "changes_requested"`, `review_note = body.note` (missing body = `null`, clears the note), `approved_at = null`.
- Request status becomes `in_progress` (from `sent` or when reopening a `complete` request); `completed_at = null` when it was complete.
- If `due_date` is set and the client has `contact_email`: reschedule reminders (cancel scheduled, then schedule future ones from `due_date`).
- Audit `request_item.changes_requested` with `details.note`.

**POST /requests/{request_id}/reminders** — manual reminder, sent immediately:
- Request must be `sent` or `in_progress` → else `409 conflict`.
- Client must have `contact_email` → else `422 validation_error`.
- At least one outstanding item (`pending` / `changes_requested`) → else `409 conflict` ("No outstanding items to remind about.").
- Calls `reminder_service.send_reminder_now(...)`: issues a fresh upload token (existing active links are **not** revoked; every link stays valid until its own expiry), queues the reminder email (`kind = "manual"`, `outstanding_count` = outstanding item count, `firm_id=request.firm_id`, `related_type="document_request"`, `related_id=request.id`), inserts a `Reminder` row with `kind = "manual"`, `status = "sent"`, `scheduled_for = sent_at = now`. Returns that row as `ReminderOut`. (`outstanding_count` may be omitted when `request.items` is loaded; the service then counts `pending` + `changes_requested`.)
- Audit `reminder.sent` with the acting user (`actor_type = "user"`, `actor_user_id = auth.user.id`).

**Background reminder processing (no HTTP endpoint):** a CLI job (builder E, `app/jobs/`) calls `process_due_reminders(session, now=None)` and commits. For each due `scheduled` reminder: cancelled if the request is missing or in `draft` / `complete` / `cancelled` or has no outstanding items; otherwise a fresh token is issued, the reminder email is queued (`kind` = reminder kind, `firm_id=request.firm_id`, `related_type="document_request"`, `related_id=request.id`), the reminder is marked `sent` (`sent_at = now`) and audit `reminder.sent` is recorded with `actor_type = "system"`. Returns `{"sent": n, "cancelled": m}`.

### 3.6 Public uploads (builder D — router prefix `/public`, **no auth**)

Magic-link endpoints. The raw token is sent in the `X-Upload-Token` header, never in the
URL path, so it never appears in access logs or `Referer` headers. A missing/blank
header is treated as an unknown token. Resolution uses `resolve_token` followed by an
open-request check and `ensure_token_active`: unknown/blank token, or a token whose
request is not in `sent`/`in_progress` (draft, complete, cancelled), returns
`404 {"detail":"Upload link is invalid.","code":"not_found"}`; a revoked or expired
token for an open request returns `410 gone`. Closed requests deliberately return the
same `404` as unknown links so the link's past existence is not leaked. Errors keep the
standard JSON error body.

| Method | Path | Request | Success | Errors |
|---|---|---|---|---|
| GET | `/public/upload` | header `X-Upload-Token` (required) | `200 PublicUploadPageOut` | `404`, `410` |
| POST | `/public/upload/items/{item_id}/uploads` | header `X-Upload-Token` (required); `multipart/form-data`: `file` (required file), `uploader_name` (optional text ≤ 200) | `201 UploadOut` | `400`, `404`, `409`, `410`, `413`, `422` |

**GET /public/upload**
- Resolve token → `404` (missing/unknown/closed request) / `410` (revoked or expired). Load the request with client, firm, items (by `position` asc) and each item's uploads (`created_at` asc). Update `token.last_used_at = now`.
- `firm_name = firm.name`, `client_name = client.name`, `request_title = request.title`, `period_label`, `due_date`, `expires_at = token.expires_at`, `is_expired = false` (expired tokens produce `410`, so a returned page is never expired), `request_status = request.status`, `can_upload = request.status in {"sent", "in_progress"}`, `items[]` with `{id, label, description, required, status, review_note, uploads}`.
- The `upload_url` sent to clients is `{FRONTEND_URL}/upload#{raw_token}` (token in the URL fragment). The frontend page at `/upload` reads the token from the fragment and sends it to `GET /public/upload` in the `X-Upload-Token` header.

**POST /public/upload/items/{item_id}/uploads**
- Resolve token → `404` (missing/unknown/closed request) / `410` (revoked or expired). `item_id` must belong to the token's request → `404`.
- Item status must not be `approved` → `409 conflict`.
- Store via `storage_service.store_upload(file, firm_id=request.firm_id, request_id=request.id, item_id=item.id)` → `400 invalid_file_type` (extension not allowed including extensionless files, contents unverifiable, or contents do not match the extension) or `413 file_too_large` before anything is written.
- Insert an `Upload` row with the `StoredFile` fields (`firm_id`, `client_id = request.client_id`, `request_id`, `request_item_id = item.id`, `original_filename`, `stored_name`, `storage_path`, `content_type`, `size_bytes`, `sha256`) and `uploader_name` (trimmed; empty → `null`). If flushing the row fails, delete the stored file and re-raise.
- Item: `status = "uploaded"`, `uploaded_at = now`, `approved_at = null`; `review_note` is left untouched. Uploads are append-only (a new file is a new row; earlier uploads stay attached to the item). If the request was `sent` → `in_progress`. Update `token.last_used_at = now`.
- Audit `upload.created` with `actor_type = "client"`, `actor_user_id = null`: `entity_type = "upload"`, `entity_id = upload.id`, `details = {"request_id", "request_item_id", "original_filename", "size_bytes", "uploader_name"}`.
- Response `201 UploadOut`.

### 3.7 Uploads — firm side (builder D — router prefix `/uploads`)

Require auth and are firm-scoped (`Upload.firm_id == auth.firm.id`).

| Method | Path | Success | Errors |
|---|---|---|---|
| GET | `/uploads/{upload_id}/download` | `200` binary stream of the stored file | `404` (not in firm, row missing, or file missing on disk) |
| DELETE | `/uploads/{upload_id}` | `204` | `404`, `409` |

- **Download**: `Content-Type` = stored `content_type` or `application/octet-stream`; `Content-Disposition: attachment; filename="<original_filename>"` (RFC 5987 `filename*` allowed for non-ASCII); header `X-Content-Type-Options: nosniff`. Resolve the on-disk path with `resolve_stored_path(upload.storage_path)` — a traversal attempt or missing file is `404`.
- **Delete**: allowed only while the parent request is `sent` or `in_progress` and the parent item is not `approved` → else `409 conflict`. Delete the DB row and the stored file (`delete_stored_file`). If the item then has no uploads left and its status is `uploaded` → item `status = "pending"`, `uploaded_at = null`. Audit `upload.deleted` (`actor_type = "user"`, `details = {"request_id", "request_item_id", "original_filename"}`).

### 3.8 Dashboard (builder E — router prefix `/dashboard`)

| Method | Path | Auth | Success |
|---|---|---|---|
| GET | `/dashboard/summary` | yes | `200 DashboardSummary` |

Definitions (firm-scoped; `today` = current UTC date):

| Field | Definition |
|---|---|
| `totals.active_clients` | clients with `status = "active"` |
| `totals.open_requests` | requests with `status in {"sent", "in_progress"}` |
| `totals.overdue_requests` | open requests with `due_date < today` |
| `totals.pending_items` | items of open requests with `status in {"pending", "changes_requested"}` |
| `totals.awaiting_review_items` | items of open requests with `status = "uploaded"` |
| `blockers` | open requests that have at least one item not yet `approved` (`total_items > approved_items`), max 50 |

`blockers` ordering: requests with a `due_date` before those without, `due_date` ascending
(overdue first), then `created_at` ascending. Per blocker:

- `pending_items` = items with status `pending` or `changes_requested` (still with the client)
- `uploaded_items` = items with status `uploaded` (waiting for the firm's review)
- `approved_items` = items with status `approved`
- `total_items` = all items
- `days_overdue` = `(today − due_date).days` when `due_date` is set and before today, else `0`
- `completion_pct` = `round(100 * approved_items / total_items)` as an integer `0–100` (`0` when there are no items)

### 3.9 Audit log (builder E — router prefix `/audit`)

| Method | Path | Auth | Query | Success |
|---|---|---|---|---|
| GET | `/audit` | yes | `entity_type?` (string), `entity_id?` (UUID), `limit`, `offset` | `200 AuditList` |

- Firm-scoped via `AuditRepository.list(...)`; ordered `created_at` desc (tie-break `id` desc). Filters are optional and AND together. Invalid `entity_id` / `limit` → `422`.

### 3.10 Billing (router prefix `/billing`)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| POST | `/billing/webhook` | Stripe signature | Stripe event JSON (`Stripe-Signature` header) | `200 {"received": true, "status": "processed" \| "ignored" \| "stale" \| "duplicate"}` | `400 invalid_signature`; `400 invalid_event`; `404` when billing is disabled |
| GET | `/billing/entitlement` | verified | — | `200 EntitlementOut` (`billing_enabled`, `entitled`, `status?`, `plan?`, `grace_until?`) | `401`, `403 email_not_verified` |

- Webhook signatures are verified against the raw body with `STRIPE_WEBHOOK_SECRET` and `STRIPE_WEBHOOK_TOLERANCE_SECONDS`; invalid/missing/stale signatures → `400 invalid_signature`. Event ids are deduped in `stripe_events`; `processed` and `stale` events stay recorded, while `ignored` events are not recorded so a later Stripe retry can succeed.
- Entitlements are derived only from verified `customer.subscription.created/updated/deleted` events bound to a `billing_customers` mapping. `active`/`trialing` require a mapped plan and, when `current_period_end` is present, a future period end; `past_due` allows access until `grace_until`.

---

## 4. Audit actions (canonical)

`details` is free-form JSON, but include the fields noted where relevant. `actor_type = "user"` entries set `actor_user_id = auth.user.id`.

| Action | `entity_type` | `entity_id` | `actor_type` | When |
|---|---|---|---|---|
| `user.registered` | `user` | new user id | `user` | register (actor = the new user) |
| `client.created` | `client` | client id | `user` | POST /clients |
| `client.updated` | `client` | client id | `user` | PATCH /clients/{id} changing non-status fields |
| `client.archived` | `client` | client id | `user` | PATCH sets status `archived` |
| `client.restored` | `client` | client id | `user` | PATCH sets status `active` |
| `client.deleted` | `client` | client id | `user` | DELETE /clients/{id} (`details.name`) |
| `template.created` | `checklist_template` | template id | `user` | POST /templates |
| `template.updated` | `checklist_template` | template id | `user` | PATCH /templates/{id} |
| `template.archived` | `checklist_template` | template id | `user` | POST /templates/{id}/archive |
| `template.restored` | `checklist_template` | template id | `user` | POST /templates/{id}/restore |
| `template.deleted` | `checklist_template` | template id | `user` | DELETE /templates/{id} (`details.name`) |
| `request.created` | `document_request` | request id | `user` | POST /requests |
| `request.updated` | `document_request` | request id | `user` | PATCH /requests/{id} |
| `request.sent` | `document_request` | request id | `user` | POST /requests/{id}/send (`details.resend` bool) |
| `request.deleted` | `document_request` | request id | `user` | DELETE /requests/{id} (`details.title`) |
| `request.completed` | `document_request` | request id | `user` | last item approved |
| `request_item.approved` | `request_item` | item id | `user` | approve (`details.request_id`) |
| `request_item.changes_requested` | `request_item` | item id | `user` | request-changes (`details.request_id`, `details.note`) |
| `reminder.sent` | `document_request` | request id | `user` (manual) / `system` (job) | manual reminder / due reminder processed |
| `upload.created` | `upload` | upload id | `client` | public upload (`details` as in §3.6) |
| `upload.deleted` | `upload` | upload id | `user` | DELETE /uploads/{id} |

Recording is `await record_audit(session, ...)` from `app/services/audit_service.py`
(flushes; the request transaction commits).

---

## 5. Email outbox

All outgoing mail is queued in `email_outbox` by `app/services/email_service.py`
(`queue_email`, `send_magic_link_email`, `send_reminder_email`). The two send helpers
require keyword-only `firm_id` and `related_id`, with `related_type` defaulting to
`"document_request"`; callers pass `firm_id=request.firm_id, related_id=request.id`.
There is no real
transport in v1; a worker/CLI can later read `sent_at IS NULL` rows. Bodies are plain
text, mention CloseRoom and the firm name, contain the upload URL, and state the number
of outstanding documents. `kind` values: `magic_link`, `before_due`, `overdue`, `manual`.
