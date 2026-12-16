# CloseRoom Frontend

Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4 frontend for
CloseRoom. See the [root README](../README.md) for full project setup and the backend,
and [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md) for tokens, UI primitives and the 3-layer
conventions.

## Setup

```powershell
cd frontend
npm install
copy .env.example .env.local   # NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SITE_URL
npm run dev
```

Open `http://localhost:3000`. The backend must be running at
`http://localhost:8000` (see root README).

## Scripts

```powershell
npm run dev      # development server
npm run lint     # ESLint
npx tsc --noEmit # type-check
npm run build    # production build
npm run start    # serve the production build
```

## Layout

- `src/app/` — routes: `(marketing)` public site + blog, `(auth)` login/register,
  `(app)` dashboard/clients/templates/requests/audit, `upload/[token]` public portal,
  plus `robots.ts`, `sitemap.ts`, `manifest.ts`, `llms.txt`, `opengraph-image.tsx`.
- `src/components/` — presentational and interactive UI grouped by domain.
- `src/lib/` — typed API clients (`lib/api/*` on `apiFetch`, credentials included),
  auth/session helpers, SEO metadata/schema, utilities.
- `src/content/` — blog content.

Components never call `fetch` directly; all API access goes through `src/lib/api/`.
