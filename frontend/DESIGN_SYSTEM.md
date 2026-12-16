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

## Design principles — Ledger Paper

Professional print/ledger feel for bookkeeping firms: dense, calm, and legible.

- **Flat hairline surfaces.** Cards, tables, and panels are `bg-surface` with `border border-ink-200`; no drop shadows beyond the near-flat `shadow-card` hairline, no decorative gradients, no blur blobs.
- **No pill clusters, no icon chips per metric.** Use plain figures with small mono labels; use `Badge` only for genuine state tags (compact rectangular tags, not pills). Status text uses `StatusLabel` / `StatusDot` without backgrounds.
- **Sentence-case table headers and titles.** No uppercase body copy or tracked eyebrow headlines. Uppercase is reserved for mono metadata labels (e.g. `DescriptionList` `dt`, at most one small label per view).
- **Monospace for meta.** Dates, IDs, amounts, tokens, URLs and micro-labels use `font-mono`; numeric values use `tabular-nums` or the `num` utility.
- **Ink-black primary actions.** Primary buttons are `bg-ink-950 text-paper`; pine green (`brand-*`) is for links, focus, secondary actions, and status accents. Ochre (`accent-*`) is used sparingly.
- **Minimal motion.** Transitions are `transition-colors duration-150` only; no scale/transform animations. All motion respects `prefers-reduced-motion`.
- **Accessible by default.** Preserve semantic elements, `aria-*` wiring, focus-visible outlines (2px `brand-600`, offset 2), and `role="alert"`/`role="status"` behavior.

---

## 2. Design tokens

Tokens live in `src/app/globals.css` as Tailwind v4 `@theme` variables, so every color is a utility: `bg-paper`, `text-ink-900`, `bg-brand-600`, `border-ink-200`, `bg-brand-50`, `text-success`, `bg-success-soft`, `shadow-card`.

| Group | Tokens | Notes |
| --- | --- | --- |
| Surfaces | `paper` `#F7F4EC` (page bg), `surface` `#FFFDF8` (cards/inputs) | Warm ledger paper, no dark mode |
| Ink | `ink-50` `#F2EEE5` … `ink-950` `#12110E`; 100 `#E9E4D8`, 200 `#DCD5C6` (hairlines), 300 `#C4BCAA`, 400 `#9A917E`, 500 `#6B6355`, 600 `#5B564B` (muted text), 700 `#403C35`, 800 `#2C2923`, 900 `#1C1A16` (primary text) | Warm graphite/stone scale |
| Brand | `brand-50` `#E4EDE5` … `brand-900` `#0E2C20`; 200 `#B9D2C0`, 500 `#2A6C53`, 600 `#1F5A43` (pine), 700 `#174633` | Links, focus rings, secondary actions, status accents |
| Accent | `accent-50` `#FBF4E4` … `accent-900` `#553818`; 500 `#B57F22` (ochre) | Used sparingly for highlights only |
| Semantic | `success` `#2E6B4F` / `success-soft` `#E7F0E8`; `warning` `#8A5A12` / `warning-soft` `#F6EDDA`; `danger` `#A33A2B` / `danger-soft` `#F7E5E0`; `info` `#2F5D7C` / `info-soft` `#E5EDF3` | Status colors; use `*-soft` for backgrounds |
| Elevation | `shadow-card` `0 1px 0 rgba(28,26,22,0.03)` (near-flat), `shadow-overlay` `0 8px 24px -12px rgba(18,17,14,0.28)` | Cards rely on hairline borders; overlay only for floating layers |
| Radius | `--radius-sm` 4px, `md` 6px, `lg` 8px, `xl` 10px, `2xl` 12px, `3xl` 14px | Tighter scale; `rounded-full` only for dots and thin progress bars |

Rules of thumb: page = `bg-paper text-ink-900`; cards = `bg-surface border border-ink-200 rounded-lg`; primary action = `bg-ink-950 text-paper hover:bg-ink-800`; secondary action = `bg-brand-50 text-brand-800 border border-brand-200`; muted copy = `text-ink-600`; hairlines = `border-ink-100`/`border-ink-200`; never use raw Tailwind palette colors (`red-500`, `emerald-600`) for product UI.

### Fonts & base styles

- **Sans (body/UI):** IBM Plex Sans → `font-sans` (default on `body`), CSS var `--font-plex-sans` mapped to `--font-sans` and `--font-display`. Headings are all sans — no serif anywhere.
- **Mono (meta/IDs/dates):** IBM Plex Mono → `font-mono`, CSS var `--font-plex-mono` mapped to `--font-mono`.
- Both are loaded with `next/font/google` in `src/app/layout.tsx` (`display: swap`). Base CSS has a system fallback stack behind the var() so text stays readable if font variables are absent.
- Base CSS (`@layer base`): antialiased text, smooth scrolling (disabled under `prefers-reduced-motion`), `:focus-visible` outline 2px `brand-600` with 2px offset, brand selection color (`brand-100` bg, `ink-950` text), `text-wrap: balance` on `h1`–`h6`, `::placeholder` ink-400. `h1`/`h2` use `var(--font-sans)` with `letter-spacing: -0.02em`.
- Utility `num` = `font-variant-numeric: tabular-nums lining-nums` for aligned figures (Tailwind's `tabular-nums` also works).
- Card/table/section titles are `h3` by default; keep heading levels sequential on each page.
- **Skip link:** root layout renders a skip link pointing at `#main-content`. Every page must render `<main id="main-content">`.

---

## 3. UI primitives (`src/components/ui/`)

All are named exports, accept `className` (merged with `cn`), spread native props, use semantic HTML. Existing element-based primitives use `"use client"` + `forwardRef`. New layout/status primitives (`back-link`, `page-header`, `status`, `progress`, `description-list`, `loading-panel`) are server-safe and do not import domain code. Icons (`icons.tsx`) are plain server-safe SVG components.

### `button.tsx`

```tsx
import { Button, buttonStyles } from "@/components/ui/button";
```

- `<Button variant="primary" size="md" loading={false} fullWidth={false} />`
- `variant`: `primary` (ink-black `bg-ink-950 text-paper`), `secondary` (`bg-brand-50 text-brand-800 border-brand-200`), `outline` (`border-ink-300 bg-surface`), `ghost`, `danger` (`bg-danger text-white`) — default `primary`.
- `size`: `sm` (h-8), `md` (h-9), `lg` (h-10) — default `md`. Radius `rounded-md`; transitions are `transition-colors duration-150` only.
- `loading` shows a spinner, sets `disabled` and `aria-busy`; `type` defaults to `"button"`.
- For links: `<Link href="/login" className={buttonStyles({ variant: "primary", size: "lg", fullWidth: true })}>`.

### Form controls

- **`Input`** (`input.tsx`) — native `<input>`; `type` defaults to `text`; optional `invalid?: boolean` sets `aria-invalid` and danger border. `h-9 rounded-md border-ink-300 bg-surface shadow-none`, hover `border-ink-400`, focus `border-brand-500`.
- **`Textarea`** (`textarea.tsx`) — native `<textarea>`; `rows` defaults to `4`; optional `invalid`. `py-2`, same flat border/focus treatment.
- **`Select`** (`select.tsx`) — native `<select>` styled with a decorative chevron wrapper; pass `<option>` children; optional `invalid`. `h-9`.
- **`Label`** (`label.tsx`) — `<label>`; `text-[13px] font-medium text-ink-700`, no uppercase; `required` appends a decorative `*`.
- **`Field`** (`field.tsx`) — label + hint + error wrapper; generates an id with `useId` when none is given and clones the single child control to wire `id`, `aria-describedby`, `aria-invalid` and `required`. Hint `text-xs text-ink-500`; error `text-xs text-danger` with `role="alert"`:

```tsx
<Field label="Email" hint="We'll send the magic link here." error={errors.email} required>
  <Input type="email" name="email" autoComplete="email" />
</Field>
```

Props: `label`, `children` (one control), `id?`, `htmlFor?`, `hint?`, `error?`, `required?`, `className?`.

### `card.tsx`

`Card`, `CardHeader`, `CardTitle` (`as?: "h2" | "h3" | "h4"`, default `h3`), `CardDescription`, `CardContent`, `CardFooter`. Flat: `rounded-lg border border-ink-200 bg-surface`, **no shadow**; paddings `p-4 sm:p-5`. `CardTitle` is `text-base font-semibold tracking-tight text-ink-950`; `CardDescription` is `text-sm text-ink-600`. Compose as:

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

Compact rectangular tag (NOT a pill): `rounded-sm border px-1.5 py-0.5 text-[11px] leading-4 font-medium`. `<Badge tone="neutral" />`, `tone`: `neutral | brand | success | warning | danger | info` (default `neutral`), each a subtle soft bg + hairline border + tone text. Renders a `<span>`.

### `alert.tsx`

Flat callout: `rounded-md` with `border-y border-r border-l-2` and tone left rule; `tone` sets the background (`bg-*-soft` tint), left rule (`border-l-info|success|warning|danger`), and icon color. Title is `font-semibold text-ink-950`; body copy is always `text-ink-800` (no tone-colored long copy).

`<Alert tone="warning" title="Link expired">Ask the client to resend.</Alert>`
`tone`: `info | success | warning | danger` (default `info`), optional `title`. `danger`/`warning` default to `role="alert"`, `info`/`success` to `role="status"`; override with `role`.

### `spinner.tsx`

`<Spinner size="md" />`, `size`: `xs | sm | md | lg`. Decorative by default (`aria-hidden`); pass `label="Loading clients"` to render a `role="status"` wrapper with visually hidden text.

### `empty-state.tsx`

`<EmptyState icon={<IconClients />} title="No clients yet" description="..." action={<Button>Add client</Button>} />` — `title` is required; `icon`, `description`, `action` optional. No circular icon chip: `icon` renders as a small muted inline glyph (`text-ink-400`, 20px) above the title; title `text-base font-semibold text-ink-950`, description `text-sm text-ink-600`. Keep padding modest (`px-4 py-8`).

### `table.tsx`

`TableContainer` (`rounded-lg border border-ink-200 bg-surface`, overflow-x wrapper), `Table`, `THead` (`border-b border-ink-200`), `TBody` (`divide-y divide-ink-100`, row hover `bg-ink-50/60`), `TR`, `TH` (`bg-ink-50/70 px-4 py-2.5 text-xs font-medium text-ink-600`, sentence case — no uppercase/tracking, defaults `scope="col"`), `TD` (`px-4 py-2.5 text-sm text-ink-800`). Example:

```tsx
<TableContainer>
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

Available: `LogoMark`, `IconDashboard`, `IconClients`, `IconRequests`, `IconTemplates`, `IconAudit`, `IconLogout`, `IconPlus`, `IconSearch`, `IconUpload`, `IconCheck`, `IconAlert`, `IconInfo`, `IconClock`, `IconFile`, `IconArrowRight`, `IconArrowLeft`, `IconMenu`, `IconClose`, `IconExternal`, `IconDownload`, `IconTrash`, `IconEdit`.

### `back-link.tsx`

```tsx
import { BackLink } from "@/components/ui/back-link";
<BackLink href="/clients">Clients</BackLink>
```

`href: string`, `children: ReactNode`, `className?: string`. Next `<Link>` inline-flex `gap-1.5 text-[13px] font-medium text-ink-600 hover:text-ink-950` with `<IconArrowLeft className="h-3.5 w-3.5" />`.

### `page-header.tsx`

```tsx
import { PageHeader } from "@/components/ui/page-header";
<PageHeader
  title="Requests"
  description="Everything waiting on clients this week."
  backHref="/clients"
  backLabel="Clients"
  actions={<Button>New request</Button>}
/>
```

Props: `title: string`, `description?: ReactNode`, `backHref?: string`, `backLabel?: string` (default `"Back"`), `actions?: ReactNode`, `className?: string`. Renders `<header>`: optional `BackLink` above; `<h1 className="text-2xl font-semibold tracking-tight text-ink-950 sm:text-[1.75rem]">` + description `mt-1 max-w-2xl text-sm text-ink-600` on the left; `actions` in a `flex shrink-0 items-center gap-2` row on the right.

> `PageHeader` renders the page's single `<h1>` — use it at most once per page.

### `status.tsx`

```tsx
import { StatusDot, StatusLabel } from "@/components/ui/status";
<StatusLabel tone="warning">Missing bank statements</StatusLabel>
```

- `export type StatusTone = "neutral" | "brand" | "success" | "warning" | "danger" | "info"`
- `StatusDot({ tone = "neutral", className? })` — `h-1.5 w-1.5 rounded-full`, `aria-hidden="true"`; colors `ink-400 | brand-600 | success | warning | danger | info`.
- `StatusLabel({ tone = "neutral", children, className?, dot = true })` — inline-flex `gap-1.5 text-[13px] font-medium leading-5 whitespace-nowrap` with tone text color and optional dot. No pill backgrounds; use instead of `Badge` for status text.

### `progress.tsx`

```tsx
import { ProgressBar } from "@/components/ui/progress";
<ProgressBar value={62} label="Q3 close progress" tone="brand" size="sm" />
```

`ProgressBarProps`: `value: number` (clamped 0–100), `label?: string` (sets `aria-label`), `tone?: "brand" | "success" | "danger" | "ink"` (default `brand`), `size?: "sm" | "md"` (`h-1` / `h-1.5`, default `md`), `className?`. Wrapper `role="progressbar"` with `aria-valuemin/max/now` on `rounded-full bg-ink-100`; inner fill width `${clamped}%`, no animation. Pass `label` whenever the bar is not already labelled by adjacent visible text.

### `description-list.tsx`

```tsx
import { DescriptionList } from "@/components/ui/description-list";
<DescriptionList
  columns={3}
  items={[
    { label: "Client", value: "Dana Whitfield" },
    { label: "Due", value: "Nov 14, 2026", mono: true },
    { label: "Request ID", value: "req_8f2a", mono: true },
  ]}
/>
```

`DescriptionItem = { label: string; value: ReactNode; mono?: boolean; className?: string }`; `DescriptionListProps = { items: DescriptionItem[]; columns?: 2 | 3 | 4; className?: string }` (default `4` → `sm:grid-cols-2 lg:grid-cols-4`). `<dl>` grid; `dt` is `font-mono text-[11px] tracking-wide text-ink-500 uppercase`; `dd` is `mt-1 text-sm leading-5 text-ink-900 break-words` (with `mono` → `font-mono text-[13px]`). Callers pass `"—"` themselves for empty values.

### `loading-panel.tsx`

```tsx
import { LoadingPanel } from "@/components/ui/loading-panel";
<LoadingPanel label="Loading requests…" />
```

`{ label = "Loading…", className? }`. `role="status"` flat panel `rounded-lg border border-ink-200 bg-surface px-6 py-14 text-sm text-ink-600` with `<Spinner size="sm" className="text-brand-600" />` + label. Use for route/section loading states instead of bespoke skeletons.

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
