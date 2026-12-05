# Factory Voice

Factory Voice is a mobile-first worker-protection prototype built on the support-navigation scaffold. A worker can report a workplace problem on the website or over USSD, receive a private case code and PIN, and follow up without an account or smartphone.

The repository also keeps the HEAR ME support explorer: optional AI-assisted category suggestions, manual fallback, and a synthetic resource directory. AI is optional and is never required to report a problem or explore support options.

## Status

The application includes a responsive public site, anonymous reporting and case tracking, a support explorer, USSD callback flow, and a staff case dashboard. It remains a prototype: it is not an emergency service, a verified referral directory, or a clinical or legal tool. Demo resources are synthetic and must never be presented as real or operational.

Factory Voice stores only a minimal operational case record needed for follow-up. It does not store names, perpetrator identities, medical records, or full narrative case histories.

## Quick start

From the repository root, run these two commands:

```powershell
pnpm setup
pnpm start
```

`pnpm setup` creates `.env` with random development secrets, creates the Python
virtual environment, installs backend and frontend dependencies, migrates the
database, loads the synthetic directory fixtures, and seeds a demo staff login
with a few sample cases. It is safe to run more than once.

`pnpm start` launches the Django API, public website, and separate staff
dashboard together. Press `Ctrl+C` once to stop all three.

- Website: `http://localhost:5173`
- Staff dashboard: `http://localhost:5174` (local demo username `staff`, password `factoryvoice`)
- Staff application: `http://localhost:5174/applystaff`
- API health: `http://localhost:8000/api/health`

The public website does not include staff dashboard routes or a staff login link.
Staff APIs also enforce Django staff permissions independently of the frontend.
To start only the dashboard frontend, run `pnpm dev:dashboard`; it uses port 5174.

The `api:*` scripts (`pnpm api:migrate`, `pnpm api:test`, and so on) automatically
use the project virtual environment, so you never need to activate it first.
Re-seed the demo login and sample cases at any time with `pnpm api:seed`.

## Stack

| Area | Choice |
|---|---|
| Backend | Python, Django, Django REST Framework |
| Frontend | TypeScript, React, Vite |
| Channels | Website and USSD via an Africa's Talking-style callback |
| Shared code | Category IDs and API types in `packages/shared` |
| Database | SQLite for prototype; PostgreSQL if a shared deployment is needed |
| AI | Mock analyzer by default; approved provider only after review |
| Repository | Single Git monorepo |

## Repository structure

```text
hear-me/
  apps/
    api/                     Django backend
      config/                Settings, URLs, WSGI/ASGI
      hear_me/
        core/                Health and support-category endpoints
        resources/           Synthetic support-directory entries
        complaints/          Factory Voice cases, USSD engine, admin API
      tests/                 Backend tests
      manage.py              Django management entrypoint
      requirements.txt       Python dependencies
    web/                     TypeScript/React frontend
      src/                   App, workflow components, styles, demo fallback data
      public/                Local static illustrations
      index.html             Vite HTML entry
      package.json           Frontend scripts and dependencies
      vite.config.ts         Vite config
  packages/
    shared/                  Stable category IDs and API types
  docs/                      SRS and supporting documentation
  fixtures/                  Synthetic demo data
  .env.example               Environment variable template
  package.json               Root pnpm workspace scripts
  pnpm-workspace.yaml        pnpm workspace package locations
  pnpm-lock.yaml             Locked frontend dependency versions
  README.md                  This file
```

## Prerequisites

- Python 3.12+
- Node.js 20+
- pnpm 11+

## Setup

### 1. Configure environment

Copy `.env.example` to `.env`:

```powershell
Copy-Item .env.example .env
```

Use a long random value for `DJANGO_SECRET_KEY`, `PHONE_HMAC_SECRET`, and any future provider keys before non-local use.

### 2. Install backend dependencies

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r apps/api/requirements.txt
```

### 3. Install frontend dependencies

```powershell
pnpm install
```

### 4. Prepare the database

```powershell
pnpm api:migrate
pnpm api:loaddata
```

### 5. Create an administrator

```powershell
.venv\Scripts\python.exe apps/api/manage.py createsuperuser
```

The first Django superuser is created locally with this command; demo setup
creates a normal staff account, not a superadmin. Sign in at
`http://localhost:5174` with the superuser to review applications in the
**Staff applications** section. Prospective staff can open
`http://localhost:5174/applystaff` or choose **Submit an application** on the
dashboard sign-in screen. They submit their work details without receiving
access; a superuser can approve or reject each application. Approval creates an
inactive caseworker account. The superuser must share the generated, 24-hour
activation link privately with the approved applicant; the applicant sets a
password before signing in. The activation page displays the account username.
Ordinary staff accounts cannot review applications.

The frontends are intentionally separate: `http://localhost:5173` serves only
the public reporting site, while `http://localhost:5174` serves only staff
sign-in, applications, and dashboard pages.

### 6. Run the app

The simplest option starts both servers in one terminal:

```powershell
pnpm start
```

If you prefer separate terminals, run `pnpm api:run`, `pnpm dev:web`, and
`pnpm dev:dashboard` in separate terminals.

Local URLs:

- Frontend: `http://localhost:5173`
- Staff dashboard: `http://localhost:5174`
- Staff application: `http://localhost:5174/applystaff`
- API health: `http://localhost:8000/api/health`
- Factory Voice report API: `http://localhost:8000/api/complaints`
- USSD callback: `http://localhost:8000/api/ussd`
- Django admin: `http://localhost:8000/admin/`

## Factory Voice reporting flow

1. A worker chooses a category, whether anyone is in immediate danger, whether to stay anonymous or request confidential follow-up, and optionally a short description.
2. The API creates an 8-digit case code and a 4-digit PIN. Only a password hash of the PIN is stored.
3. The worker receives the case code and PIN and can check status by entering both on the website.
4. The provider-independent USSD menu and callback are implemented. The configured service code is `*712#` by default, but workers cannot dial it until a provider account and callback are configured. The engine replays cumulative `text` chains, and case creation is idempotent per provider session.
5. Staff sign in through the protected dashboard to review, assign, acknowledge, update, and escalate cases. Django admin is also available for internal maintenance.
6. Cases that reach their response deadline are escalated automatically the next time the admin list is loaded.

The public website's About, Contact, report, tracking, and support areas are available from the main navigation. Staff dashboard and staff application routes are hosted separately on port 5174. Public navigation does not expose the staff login. The support explorer uses the live resource API when populated; if no directory data is available, it shows only clearly marked synthetic demo entries from `apps/web/src/mockResources.ts`. The support text-analysis request remains optional and requires explicit consent.

Privacy rules for cases:

- Anonymous reports do not require an account or phone number.
- USSD-supplied phone numbers are never written raw; a keyed HMAC is kept only when SMS or phone-call follow-up is explicitly requested.
- A web worker who asks for confidential SMS/call follow-up may provide a safe contact number. It is stored only for that follow-up and must be access-controlled.
- Do not add names, employer names, exact addresses, perpetrator identities, medical records, or full survivor histories.
- The case code alone is not proof of identity; the website requires the PIN, and the USSD status check is intentionally limited to non-sensitive status text.

## Checks

```powershell
pnpm typecheck:web
pnpm build:web
pnpm build:dashboard
pnpm api:check
pnpm api:test
```

## Important rules for development

- Store only the minimal operational case record needed for follow-up.
- Do not add survivor names, raw USSD phone numbers, exact addresses, perpetrator identities, medical records, or conversation histories.
- Do not log request bodies, AI descriptions, case descriptions, pins, or safe contact numbers.
- Do not send user text to an AI provider unless consent and provider-retention review are complete.
- Do not invent services, contacts, addresses, hours, or verification dates.
- Do not label demo data as verified.
- Do not route minors to adult employment or unsuitable accommodation services.
- Keep AI optional; manual navigation and reporting must work when AI fails.
- Do not claim the exit control erases browser history, network logs, or device traces.
- Do not claim Africa's Talking, SMS, or USSD production access until real credentials and carrier testing exist.
- The USSD callback and menu logic are implemented, but live dialing is not available until a provider account, callback URL, and service code are configured and tested.
- Staff sign-in uses Django sessions on the separate dashboard frontend (`http://localhost:5174`). Configure `DJANGO_CORS_ALLOWED_ORIGINS` and `DJANGO_CSRF_TRUSTED_ORIGINS` for both frontend origins; credentialed CORS is restricted to the configured origins.

## Documentation

- [SRS](docs/SRS.md)
- [Architecture](docs/architecture.md)
- [Validation gates](docs/VALIDATION.md)
- [Safety rules](docs/safety.md)
- [Security and privacy](docs/security-privacy.md)
- [API contract](docs/api-contract.md)
- [Data model](docs/data-model.md)
- [Test plan](docs/test-plan.md)
- [Demo script](docs/demo-script.md)
- [Project structure](docs/project-structure.md)

## Suggested first work items

1. Connect real Africa's Talking USSD credentials and test an end-to-end session on a carrier sandbox.
2. Verify or replace all synthetic support-directory entries before any real deployment.
3. Have Amharic USSD menu text reviewed by native speakers and check carrier UCS-2 support.
4. Add automated frontend workflow tests and continue expanding privacy, escalation, and USSD replay tests.
5. Complete a production security and privacy review, including rate limiting, deployment secrets, and operational response procedures.
6. Design any SMS follow-up only after a safety and privacy review, keeping contact data access-controlled.
