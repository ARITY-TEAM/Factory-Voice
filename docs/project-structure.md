# Project Structure

**Status:** Working repository guide  
**Purpose:** Explain the monorepo layout, ownership, and where to make changes  

> [Project README](../README.md) · [Architecture](architecture.md) · [API Contract](api-contract.md) · [Documentation index](README.md)

This document explains the monorepo layout and where work should happen.

## Root files

| Path | Purpose |
|---|---|
| `README.md` | Project overview, setup, scripts, and development rules |
| `package.json` | pnpm workspace scripts for frontend and shared package |
| `pnpm-workspace.yaml` | pnpm workspace package locations |
| `pnpm-lock.yaml` | Locked frontend dependency versions |
| `.env.example` | Environment variable template |
| `.gitignore` | Ignore rules for Python, Node, env files, databases, and build output |
| `.editorconfig` | Basic formatting rules |
| `LICENSE` | Project license |

## Backend: `apps/api/`

| Path | Purpose |
|---|---|
| `manage.py` | Django management entrypoint |
| `requirements.txt` | Python dependencies |
| `config/settings.py` | Django settings, environment variables, database, CORS, logging |
| `config/urls.py` | Root URL routing |
| `config/wsgi.py` | WSGI deployment entrypoint |
| `config/asgi.py` | ASGI deployment entrypoint |
| `hear_me/categories.py` | Canonical backend category constants |
| `hear_me/core/` | Health and category endpoints |
| `hear_me/resources/` | Resource model, serializer, list endpoint, Django admin, migrations |
| `hear_me/complaints/` | Factory Voice case models, privacy helpers, services, serializers, USSD engine, views, admin, migrations |
| `hear_me/ai/` | Mock analyzer, request validation, analyze endpoint |
| `tests/test_smoke.py` | Backend smoke tests |
| `tests/test_complaints.py` | Factory Voice API, admin, USSD, and service tests |

Backend work should stay inside `apps/api/`. Store only the minimal Factory Voice case record; do not add full survivor histories or sensitive logging.

## Frontend: `apps/web/`

| Path | Purpose |
|---|---|
| `index.html` | Vite HTML entry |
| `dashboard.html` | Separate Vite HTML entry for the staff dashboard |
| `package.json` | Frontend scripts and dependencies |
| `tsconfig.json` | TypeScript configuration |
| `vite.config.ts` | Public-site Vite configuration on port 5173 |
| `vite.dashboard.config.ts` | Staff dashboard configuration on port 5174 |
| `src/main.tsx` | React entrypoint |
| `src/App.tsx` | Factory Voice shell with report, track, support, safe exit, and API status |
| `src/dashboard-main.tsx` | Staff dashboard React entrypoint |
| `src/DashboardApp.tsx` | Staff dashboard and staff application routes |
| `src/components/ReportForm.tsx` | Website reporting form and case receipt |
| `src/components/TrackCase.tsx` | Case code and PIN lookup |
| `src/components/SupportExplorer.tsx` | Manual support categories and optional AI suggestions |
| `src/components/UssdCard.tsx` | USSD guidance and menu preview |
| `src/styles.css` | Shared styles for the public site and dashboard |

Frontend work should stay inside `apps/web/`. Sensitive state belongs in component memory only.

## Shared package: `packages/shared/`

| Path | Purpose |
|---|---|
| `src/categories.ts` | Stable support-category IDs and display names |
| `src/complaints.ts` | Factory Voice complaint categories, request/response types |
| `src/api.ts` | API request/response TypeScript types |
| `src/index.ts` | Public exports |

When changing a category ID or API schema, update `packages/shared` and the Django constants/tests together.

## Documentation: `docs/`

| Path | Purpose |
|---|---|
| `SRS.md` | Full software requirements specification |
| `README.md` | Documentation index |
| `architecture.md` | Architecture and selected stack |
| `project-structure.md` | This file |
| `VALIDATION.md` | Validation gates and sign-off records |
| `safety.md` | Safety rules and prohibited behaviors |
| `security-privacy.md` | Privacy and security requirements |
| `api-contract.md` | Endpoint contract |
| `data-model.md` | Support categories, Factory Voice case schema, resource schema, and excluded data |
| `test-plan.md` | Testing strategy and acceptance checks |
| `demo-script.md` | Synthetic demo flow |

Update documentation when the API, data model, safety behavior, or architecture changes.

## Fixtures: `fixtures/`

| Path | Purpose |
|---|---|
| `resources.demo.json` | Synthetic resource-directory entries for local demo and testing |

Never put real contacts, real addresses, or operational service claims into fixtures unless validation is complete.

## Generated or ignored files

These files may appear locally but are not source files:

- `.venv/`
- `node_modules/`
- `dist/`
- `apps/api/db.sqlite3`
- `__pycache__/`
- `.env`

## Ownership guide

| Area | Main owner |
|---|---|
| Django API, models, admin | Backend |
| React UI and accessibility | Frontend |
| Shared IDs and API types | Both backend and frontend |
| AI analyzer and harmful-output tests | Backend + Safety |
| Safety copy and minor pathway | UX/Safety + qualified reviewer |
| Resource verification | Research + authorized administrator |
| Validation sign-off | Team leads + qualified reviewers |
