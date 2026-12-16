# CloseRoom Frontend — Design System & Conventions

Foundation for the CloseRoom frontend (Next.js App Router, TypeScript, Tailwind CSS v4).
Everything in this document is ready to import via the `@/*` alias (`@/components/ui/button`, `@/lib/api/http`, ...).

---

## 1. Architecture: the 3-layer rule

```
src/app/          → Routing, layouts, page metadata only (thin composition)
src/components/   → UI layer, grouped by domain
src/lib/          → Data & logic layer (API calls, auth, SEO, pure helpers)
```

1. **`src/app/`** — route files, layouts, `generateMetadata`. Pages should read like a short outline: fetch/guard at the boundary, then compose components. No large JSX blocks, no `fetch` calls.
2. **`src/components/`** — presentational + interactive UI, grouped by domain:
   `components/ui` (shared primitives), `components/marketing`, `components/auth`, `components/app` (shell: sidebar/topbar), `components/clients`, `components/templates`, `components/requests`, `components/upload`, `components/dashboard`, `components/audit`.
3. **`src/lib/`** — all data access and logic:
   - `lib/api/<domain>.ts` — typed fetch functions (`getClients()`, `createClient(input)`, ...) that call `apiFetch` and return DTOs from `lib/api/types.ts`.
   - `lib/auth/*` — session/user helpers.
   - `lib/seo/*` — metadata/JSON-LD helpers (`site-url.ts` exists).
   - `lib/utils.ts`, `lib/site.ts` — pure helpers and site constants.

**Hard rules**

- Components and pages must **never call `fetch` directly**. Always go through a `lib/api/<domain>.ts` function built on `apiFetch`.
- `lib/` modules must not import from `components/` or `app/`.
- Use DTO types from `src/lib/api/types.ts` — never redeclare API shapes locally.
- Route groups reserved for later builders: `(marketing)`, `(auth)`, `(app)`, plus `src/app/upload/**`, `sitemap.ts`, `robots.ts`. The foundation intentionally did **not** create them.

### File ownership (Phase 2)

**Foundation-owned shared files — do NOT edit in feature work; report needed changes instead:**

- `src/app/layout.tsx`, `src/app/globals.css`, `src/app/icon.svg`
- `src/components/ui/*` (all primitives)
- `src/lib/api/http.ts`, `src/lib/api/types.ts`
- `src/lib/utils.ts`, `src/lib/site.ts`, `src/lib/seo/site-url.ts`
- `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `.env.example`, `DESIGN_SYSTEM.md`

**Feature-owned (create freely):**

| Area | Owner files |
| --- | --- |
| Marketing site | `src/app/(marketing)/**`, `src/app/page.tsx` (replace placeholder), `src/app/sitemap.ts`, `src/app/robots.ts`, `src/components/marketing/**`, `src/lib/seo/schema.ts` (+ other SEO helpers), marketing assets in `public/` |
| Auth | `src/app/(auth)/**`, `src/components/auth/**`, `src/lib/auth/**`, `src/lib/api/auth.ts` |
| App shell | `src/app/(app)/layout.tsx`, `src/components/app/**` |
| Dashboard | `src/app/(app)/dashboard/**` (or `(app)/page.tsx`), `src/components/dashboard/**`, `src/lib/api/dashboard.ts` |
| Clients | `src/app/(app)/clients/**`, `src/components/clients/**`, `src/lib/api/clients.ts` |
| Templates | `src/app/(app)/templates/**`, `src/components/templates/**`, `src/lib/api/templates.ts` |
| Requests | `src/app/(app)/requests/**`, `src/components/requests/**`, `src/lib/api/requests.ts` |
| Audit | `src/app/(app)/audit/**`, `src/components/audit/**`, `src/lib/api/audit.ts` |
| Public upload | `src/app/upload/**`, `src/components/upload/**`, `src/lib/api/public.ts` (or `upload.ts`) |

> `src/app/page.tsx` currently holds a minimal placeholder so the build passes; the marketing builder replaces it.

---

## 2. Design tokens

Tokens live in `src/app/globals.css` as Tailwind v4 `@theme` variables, so every color is a utility: `bg-paper`, `text-ink-900`, `bg-brand-600`, `border-ink-200`, `bg-brand-50`, `text-success`, `bg-success-soft`, `shadow-card`.

| Group | Tokens | Notes |
| --- | --- | --- |
| Surfaces | `paper` `#faf9f6` (page bg), `surface` `#ffffff` (cards/inputs) | Warm off-white, no dark mode |
| Ink | `ink-50` … `ink-950` (`ink-950` `#0d1b2a`) | Navy-slate text, borders (`ink-100`/`ink-200`), muted text (`ink-500`/`ink-600`) |
| Brand | `brand-50` … `brand-900` (`brand-600` `#0e7a5f`, `brand-700` `#0b614d`) | Primary actions, links, active nav, focus ring |
| Accent | `accent-50` … `accent-900` (`accent-500` `#d98e2b`) | Warm amber highlights only — sparingly |
| Semantic | `success` / `success-soft`, `warning` / `warning-soft`, `danger` / `danger-soft`, `info` / `info-soft` | Status colors; use `*-soft` for backgrounds |
| Elevation | `shadow-card` | Standard card shadow |

Rules of thumb: page = `bg-paper text-ink-900`; cards = `bg-surface border border-ink-100 shadow-card`; primary action = `bg-brand-600 text-white hover:bg-brand-700`; muted copy = `text-ink-500`; never use raw Tailwind palette colors (`red-500`, `emerald-600`) for product UI.

### Fonts & base styles

- **Sans (body/UI):** Inter → `font-sans` (default on `body`), CSS var `--font-inter` mapped to `--font-sans`.
- **Display (serif):** Fraunces → `font-display`, CSS var `--font-fraunces` mapped to `--font-display`.
- Both are loaded with `next/font/google` in `src/app/layout.tsx` (`display: swap`). Base CSS has a system fallback stack behind the var() so text stays readable if font variables are absent.
- Base CSS (`@layer base`): antialiased text, smooth scrolling (disabled under `prefers-reduced-motion`), `:focus-visible` outline 2px `brand-600` with 2px offset, brand selection color, `text-wrap: balance` on `h1`–`h6`, `::placeholder` ink-400.
- `h1` and `h2` use `font-display` automatically; `h3`–`h6` stay in the UI sans. Add `font-display` manually to display-style `h3`+ or marketing pull-quotes.
- Card/table/section titles are `h3` by default; keep heading levels sequential on each page.
- **Skip link:** root layout renders a skip link pointing at `#main-content`. Every page must render `<main id="main-content">`.

---

## 3. UI primitives (`src/components/ui/`)

All are named exports, accept `className` (merged with `cn`), spread native props, use semantic HTML, and carry `"use client"` so they can be imported from Server or Client Components. `forwardRef` is used on every element-based primitive. Icons (`icons.tsx`) are plain server-safe SVG components.

### `button.tsx`

```tsx
import { Button, buttonStyles } from "@/components/ui/button";
```

- `<Button variant="primary" size="md" loading={false} fullWidth={false} />`
- `variant`: `primary | secondary | outline | ghost | danger` (default `primary`)
- `size`: `sm | md | lg` (default `md`)
- `loading` shows a spinner, sets `disabled` and `aria-busy`; `type` defaults to `"button"`.
- For links: `<Link href="/login" className={buttonStyles({ variant: "primary", size: "lg", fullWidth: true })}>`.

### Form controls

- **`Input`** (`input.tsx`) — native `<input>`; `type` defaults to `text`; optional `invalid?: boolean` sets `aria-invalid` and danger border.
- **`Textarea`** (`textarea.tsx`) — native `<textarea>`; `rows` defaults to `4`; optional `invalid`.
- **`Select`** (`select.tsx`) — native `<select>` styled with a decorative chevron wrapper; pass `<option>` children; optional `invalid`.
- **`Label`** (`label.tsx`) — `<label>`; `required` appends a decorative `*`.
- **`Field`** (`field.tsx`) — label + hint + error wrapper; generates an id with `useId` when none is given and clones the single child control to wire `id`, `aria-describedby`, `aria-invalid` and `required`:

```tsx
<Field label="Email" hint="We'll send the magic link here." error={errors.email} required>
  <Input type="email" name="email" autoComplete="email" />
</Field>
```

Props: `label`, `children` (one control), `id?`, `htmlFor?`, `hint?`, `error?`, `required?`, `className?`.

### `card.tsx`

`Card`, `CardHeader`, `CardTitle` (`as?: "h2" | "h3" | "h4"`, default `h3`), `CardDescription`, `CardContent`, `CardFooter`. Compose as:

```tsx
<Card>
  <CardHeader>
    <CardTitle>Blocked closes</CardTitle>
    <CardDescription>Requests missing documents.</CardDescription>
  </CardHeader>
  <CardContent>...</CardContent>
  <CardFooter>...</CardFooter>
</Card>
```

### `badge.tsx`

`<Badge tone="neutral" />`, `tone`: `neutral | brand | success | warning | danger | info` (default `neutral`). Renders a `<span>`.

### `alert.tsx`

`<Alert tone="warning" title="Link expired">Ask the client to resend.</Alert>`
`tone`: `info | success | warning | danger` (default `info`), optional `title`. `danger`/`warning` default to `role="alert"`, `info`/`success` to `role="status"`; override with `role`.

### `spinner.tsx`

`<Spinner size="md" />`, `size`: `xs | sm | md | lg`. Decorative by default (`aria-hidden`); pass `label="Loading clients"` to render a `role="status"` wrapper with visually hidden text.

### `empty-state.tsx`

`<EmptyState icon={<IconClients />} title="No clients yet" description="..." action={<Button>Add client</Button>} />` — `title` is required; `icon`, `description`, `action` optional.

### `table.tsx`

`TableContainer` (overflow-x wrapper), `Table`, `THead`, `TBody`, `TR`, `TH` (defaults `scope="col"`), `TD`. Example:

```tsx
<TableContainer className="rounded-xl border border-ink-100 bg-surface">
  <Table>
    <THead><TR><TH>Client</TH><TH>Status</TH></TR></THead>
    <TBody>
      <TR><TD>Dana Whitfield</TD><TD><Badge tone="success">Active</Badge></TD></TR>
    </TBody>
  </Table>
</TableContainer>
```

### `icons.tsx`

All take `IconProps = { className?: string }`, render a 24×24 `currentColor` stroked SVG with `aria-hidden="true"`, default 24px (size via `className="h-4 w-4"`).

Available: `LogoMark`, `IconDashboard`, `IconClients`, `IconRequests`, `IconTemplates`, `IconAudit`, `IconLogout`, `IconPlus`, `IconSearch`, `IconUpload`, `IconCheck`, `IconAlert`, `IconInfo`, `IconClock`, `IconFile`, `IconArrowRight`, `IconMenu`, `IconClose`, `IconExternal`, `IconDownload`, `IconTrash`, `IconEdit`.

---

## 4. Data & logic layer (`src/lib/`)

### `lib/api/http.ts`

Environment-driven constants:

```ts
API_URL  // NEXT_PUBLIC_API_URL without trailing slash (default http://localhost:8000)
API_BASE // `${API_URL}/api/v1`
```

`apiFetch<T>(path, options?)` — browser/client-component helper:

- `path` is relative to `API_BASE` (leading `/` optional); absolute `http(s)://` URLs are left as-is.
- Options: `method` (default `GET`), `body` (JSON, auto stringified + `Content-Type: application/json`), `formData` (multipart; no Content-Type set), `query` (`Record<string, string | number | boolean | undefined | null>`; `undefined`, `null`, `""` are skipped), `signal`, `headers`, `responseType` (`"json"` default, `"blob"`, or `"response"`).
- Always sends `Accept: application/json` and `credentials: "include"` (cookie session `closeroom_session`).
- `responseType`: `"json"` parses the body as JSON; `"blob"` resolves to a `Blob` for binary downloads (empty body / `204`/`205` → `undefined`); `"response"` resolves to the raw `Response` so the caller can read the body/headers itself.
- `204/205` and empty bodies resolve to `undefined as T` (except `responseType: "response"`, which returns the raw `Response`).
- Non-2xx responses throw `ApiError` in every `responseType` mode, parsed from `{ detail, code, errors }`. Message priority: parsed `errors` (FastAPI validation specifics) → `detail` (string or validation array) → `message` → generic status fallback. `code` comes from `code` or `http_<status>`, and `details` holds the parsed error body.
- Network failures throw `ApiError` with `status: 0`, `code: "network_error"`. Abort errors are rethrown unchanged.

```ts
const blob = await apiFetch<Blob>(`/uploads/${id}/download`, { responseType: "blob" });
const url = URL.createObjectURL(blob);
```

```ts
export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
}
```

`errorMessage(err: unknown): string` returns `ApiError.message`, an `Error.message`, or a generic fallback — use it in catch blocks to show inline `Alert`s / form errors.

> `apiFetch` relies on the browser cookie jar, so call it from Client Components (`"use client"`), typically inside `useEffect`/event handlers via `lib/api/<domain>.ts` functions. It is not intended for Server Components.

`lib/api/types.ts` is the single source of truth for DTOs: `User`, `Firm`, `AuthResponse`, `ClientStatus`, `Client`, `ClientList`, `TemplateItemInput`, `TemplateItem`, `Template`, `TemplateList`, `RequestStatus`, `RequestItemStatus`, `RequestItemInput`, `Upload`, `RequestItem`, `RequestProgress`, `DocumentRequest`, `RequestList`, `SendRequestResponse`, `PublicUploadItem`, `PublicUploadPage`, `DashboardTotals`, `CloseBlockerItem`, `DashboardSummary`, `AuditLog`, `AuditList`, `Reminder` (plus union aliases `AuditActorType`, `ReminderKind`, `ReminderStatus`).

### `lib/utils.ts`

| Helper | Behavior |
| --- | --- |
| `cn(...classes)` | Joins truthy class strings (no clsx/tailwind-merge) |
| `formatDate(value, opts?)` | `"Nov 14, 2026"`; `"—"` for null/invalid; date-only strings parsed as local calendar dates |
| `formatDateTime(value, opts?)` | `"Nov 14, 2026, 3:42 PM"`; `"—"` for null/invalid |
| `relativeTime(value, now?)` | `"just now"`, `"5m ago"`, `"3h ago"`, `"2d ago"`, else formatted date |
| `formatBytes(bytes)` | `"512 B"`, `"1.4 MB"`; `"—"` for negative/non-finite |
| `initials(name)` | `"Dana Whitfield"` → `"DW"` |
| `titleCaseStatus(status)` | `"changes_requested"` → `"Changes Requested"` (use for enum badges) |
| `todayISO()` | Local `YYYY-MM-DD` for date inputs |

### `lib/site.ts` and `lib/seo/site-url.ts`

`siteConfig`: `{ name: "CloseRoom", tagline, description, url, twitterHandle, contactEmail }` (`twitterHandle` and `contactEmail` are placeholders). `getSiteUrl()` returns normalized `NEXT_PUBLIC_SITE_URL` (trailing slash stripped, falls back to `http://localhost:3000`); root layout uses it for `metadataBase`. Marketing builder adds `lib/seo/schema.ts` etc. on top of it.

---

## 5. App root, env & config

- `src/app/layout.tsx` — `<html lang="en">` with font vars, body `bg-paper font-sans text-ink-900 antialiased`, skip link, metadata (`metadataBase`, title default/template `%s | CloseRoom`, description, applicationName). No header/footer here — route groups own those. Favicon comes from `src/app/icon.svg`.
- Env (`.env.local`, `.env.example`): `NEXT_PUBLIC_API_URL=http://localhost:8000`, `NEXT_PUBLIC_SITE_URL=http://localhost:3000`.
- `next.config.ts`: `reactStrictMode: true`, `poweredByHeader: false`, security headers on every route (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`), plus the generated Turbopack Tailwind CSS loader rule and `turbopack.root`.
- Backend contract: API at `http://localhost:8000/api/v1`, cookie session `closeroom_session` (httpOnly) with CORS credentials.
- No dark mode, no UI/icon/query libraries — primitives are hand-rolled Tailwind. Keep dependencies minimal.
