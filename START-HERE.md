# START HERE — Backend Developer: Cases & USSD

**Folder:** `03-Backend-Developer-Cases-USSD`
**You own:** the Factory Voice case domain and all USSD/SMS channel behavior.
# START HERE — Frontend Developer

**Folder:** `02-Frontend-Developer`
**You own:** the public website and the separate staff dashboard.
# START HERE — General / Project Manager

**Folder:** `05-General-Project-Manager`
**You own:** everything general that no code folder owns: documentation,
validation, evidence, demo data and root project configuration.

## Files in this folder

| Path | Purpose |
|---|---|
| `apps/api/hear_me/complaints/models.py` | Case and case-update models |
| `.../privacy.py` | Phone normalization / keyed HMAC helpers |
| `.../services.py` | Case creation, tracking, SLA escalation |
| `.../serializers.py`, `views.py`, `urls.py`, `admin.py` | Public/admin case API |
| `.../categories.py` | Complaint category IDs |
| `.../ussd_engine.py` | Django USSD menu state machine |
| `.../management/commands/seed_demo.py` | Demo login and sample cases |
| `.../migrations/` | Case database schema |
| `apps/api/tests/test_complaints.py` | Case + USSD tests |
| `ussd-demo/` | Complete standalone Node/Express USSD + SMS demo, phone simulator, admin view |

No config, staff, resources, AI or frontend code is in this folder.

## Depends on (lives in other folders)

- Folder 04 → `config/` (settings, URLs), `hear_me/categories.py`,
  `hear_me/resources/` (`CaseReferral`), `manage.py`, `requirements.txt`.
- Folder 05 → `scripts/`, `fixtures/`, `.env.example`, docs.
- Folder 04 also imports your `complaints` models/services for staff APIs.

## How to run

### USSD demo — runs by itself

```powershell
cd ussd-demo
npm install
npm start
```

Open `http://localhost:3000`. For Africa's Talking, copy `.env.example` to
`.env` and add sandbox credentials. Read `ussd-demo\README.md`.

### Django cases + USSD engine

Use the merged/full project (this folder needs folder 04):

```powershell
# from the merged folder or ..\TISMA
pnpm setup
node scripts/manage.mjs test tests.test_complaints
node scripts/manage.mjs runserver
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
| `README.md` | The normal project README (overview, setup, rules) |
| `docs/` | SRS, architecture, API contract, data model, test plan, safety, security/privacy, validation, demo script, project structure, AI docs |
| `artifacts/` | Screenshots and flow summaries (report, support, wizard, channels, audit) |
| `fixtures/` | `resources.demo.json` synthetic directory data |
| `scripts/` | Root Node scripts: `setup.mjs`, `dev.mjs`, `manage.mjs`, `lib.mjs` |
| `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` | Root workspace config |
| `.env.example` | Environment template |
| `.editorconfig`, `.gitignore`, `LICENSE` | Project housekeeping |
| `TASKS.md` | Your checklist |

No application source (Python/React) is in this folder.

## Team map

| Folder | Person | Deliverable |
|---|---|---|
| `01-AI-Developer` | AI Developer | Optional AI analysis |
| `02-Frontend-Developer` | Frontend Developer | Public site + staff dashboard |
| `03-Backend-Developer-Cases-USSD` | Backend 1 | Cases + USSD/SMS |
| `04-Backend-Developer-Platform-Staff` | Backend 2 | Platform, staff, resources |
| `05-General-Project-Manager` | You | Docs, validation, demo, coordination |

## Your job

- Freeze scope, target population and MVP feature list.
- Complete `docs/VALIDATION.md` gates and collect sign-offs.
- Verify every resource entry is synthetic until sourced and dated.
- Track cross-folder changes: `docs/api-contract.md`, `docs/data-model.md`,
  shared category IDs, `ussd_engine.py`.
- Own `docs/demo-script.md`, rehearsal, screenshots and final handover.
- Keep status: done / next / blocked / risk per role.

## Running the full app

The runnable full project is `..\..\TISMA`, or merge the five folders using the
root `..\README.md`. From the merged/full project:

```powershell
pnpm setup
pnpm start
pnpm api:test
pnpm typecheck:web
```

## Rules

- One USSD session → at most one case (idempotent per provider session).
- Phone numbers: keyed HMAC only, and only with follow-up consent; never raw.
- PIN: hash only; never log or return it after creation.
- USSD status text must stay non-sensitive.
- No case descriptions/histories, names, addresses or medical data.
- Keep AI optional; case flow works without it.
- Amharic and live provider access stay unclaimed until reviewed/tested.
- Prototype: never claim emergency, verified or clinical/legal service.
- Demo data is synthetic and must stay labelled.
- No real contacts, addresses or survivor details in fixtures.
- No sensitive logging, storage or analytics.
- AI is optional; manual flows must work without it.
