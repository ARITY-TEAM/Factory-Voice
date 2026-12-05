# START HERE — Frontend Developer

**Folder:** `02-Frontend-Developer`
**You own:** the public website and the separate staff dashboard.

## Files in this folder

| Path | Purpose |
|---|---|
| `apps/web/src/` | React components, landing page, styles, API clients |
| `apps/web/index.html`, `dashboard.html` | Public site and staff dashboard entries |
| `apps/web/vite.config.ts`, `vite.dashboard.config.ts` | Dev/build configs (5173 / 5174) |
| `apps/web/package.json`, `tsconfig.json` | Frontend dependencies and TypeScript |
| `apps/web/public/` | Local illustrations |
| `packages/shared/` | Category IDs and API TypeScript types (shared with backend contract) |

No backend or AI code is in this folder.

## Depends on (lives in other folders)

- Django API for report, track, support and staff flows → folders 03 + 04.
- Root `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.env.example`
  → folder 05.
- API contract, safety, privacy docs → folder 05 (`docs/`).

## How to run

Because the workspace root files are in folder 05, run from the full project or
the merged folder (see `..\README.md`):

```powershell
cd ..\..\TISMA
pnpm start          # API + public site + staff dashboard
pnpm dev:web        # public site  -> http://localhost:5173
pnpm dev:dashboard  # staff portal -> http://localhost:5174
pnpm typecheck:web
pnpm build:web
pnpm build:dashboard
```

Copy your changes from `apps/web` / `packages/shared` into that project first.

## Rules

- Anonymous report/track must work without account, phone or GPS.
- No sensitive text/PIN in `localStorage`, `sessionStorage` or analytics.
- AI suggestions stay unconfirmed; manual categories always work.
- Public site and staff dashboard stay separated; no staff link in public nav.
- Do not change `packages/shared` IDs/types alone — agree with Backend.
- Mobile, low-bandwidth, keyboard and screen-reader checks required.
