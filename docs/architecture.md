# Architecture

**Status:** Working implementation document  
**Purpose:** Describe the selected stack, component responsibilities, request flows, and deployment boundaries  

> [Project README](../README.md) · [SRS](SRS.md) · [API Contract](api-contract.md) · [Data Model](data-model.md) · [Documentation index](README.md)

## Purpose

Factory Voice is a mobile-first worker-protection prototype built on the HEAR ME support-navigation scaffold. The architecture keeps AI optional, keeps the worker in control, and stores only the minimum operational record needed to follow up a report. Reports can arrive through the website or a stateless USSD menu; support navigation remains available without AI.

## Selected stack

| Area | Choice |
|---|---|
| Frontend | React + Vite + TypeScript |
| Backend | Python + Django + Django REST Framework |
| Channels | Website and USSD through an Africa's Talking-style callback |
| Validation | Django serializers/forms and explicit AI output schema checks |
| Database | Django ORM; SQLite for prototype, PostgreSQL for shared deployment if needed |
| AI | Mock analyzer by default; approved provider behind a backend adapter |
| Repository | Single Git monorepo |
| Styling | Consistent CSS |
| CI | Frontend typecheck/build, Django checks/tests, linting |

## Monorepo layout

```text
<repo-root>/
  apps/
    api/                 Django project, DRF API, models, admin, tests
      hear_me/
        core/            Health and support-category endpoints
        resources/       Synthetic support directory
        complaints/      Factory Voice cases, USSD engine, admin API
    web/                 TypeScript/React/Vite frontend
  packages/
    shared/              Category IDs, API request/response types, shared constants
  docs/                  SRS, architecture, validation, safety, and test documentation
  fixtures/              Synthetic resource-directory and AI test data
```

pnpm workspaces manage `apps/web` and `packages/shared`. Python dependencies and settings stay isolated under `apps/api`.

## Request flows

### Factory Voice reporting

1. Worker opens the website or dials the USSD service code.
2. Website: the worker selects a category, immediate-danger state, identity mode, contact preference, and an optional short description. USSD: the menu replays the cumulative `text` chain without a server-side session store.
3. Backend validates the request, derives priority, allocates a unique 8-digit case code, generates a 4-digit PIN, and stores only the PIN hash.
4. The worker receives the case code and PIN. The website can look up status with both values; the USSD flow shows non-sensitive status from the case code.
5. If the worker explicitly requests SMS or phone-call follow-up, the backend may keep a keyed phone HMAC. USSD numbers are never written raw; a web safe-contact number is stored only as part of that confidential follow-up record.
6. A case worker lists, assigns, acknowledges, updates, or escalates the case through the staff-only admin API or Django admin.
7. When the admin list is loaded, overdue cases are escalated automatically. A worker can also report the same case again to reopen and escalate it.

### Support navigation

1. User opens the frontend without registration.
2. Frontend loads language strings, stable categories, and public resources from the API.
3. User selects support needs manually and may optionally request AI analysis.
4. If AI is used, frontend asks for explicit consent and warns against identifying details.
5. Backend validates input, calls the mock/provider adapter, sanitizes output, and returns confirmable suggestions.
6. User accepts, removes, or rejects suggestions.
7. Frontend displays matching resources with verification status and synthetic labels where applicable.
8. User chooses a next step or exits. HEAR ME never contacts anyone automatically.

## Component responsibilities

- **Frontend:** report form, case tracking, USSD guidance, language selection, optional AI review, resource presentation, safe exit, low-bandwidth UI.
- **Complaints API:** case creation, priority/SLA derivation, PIN verification, USSD callback, staff-only case administration.
- **USSD engine:** stateless bilingual menu replay, case creation, status lookup, and repeat-report escalation.
- **Support API:** validation, category mapping, resource filtering, AI adapter, privacy rules, admin authorization.
- **Resource Directory:** Django ORM records for name, category, region, coverage, eligibility, hours, contact text, source, date, and status.
- **AI Analyzer:** bounded categorization only; no diagnosis, truth detection, legal conclusion, risk score, dispatch, or reporting.
- **Case Worker:** authenticated staff user who maintains cases and directory entries through Django admin or a protected admin API.

## Architecture rules

- Store only the minimal case record needed to follow up: case code, category, status, priority, channel, timestamps, report count, escalation, and consented contact material.
- Never store raw USSD phone numbers. Use a keyed HMAC and keep web safe-contact numbers only when the worker explicitly asks for confidential SMS/call follow-up.
- Keep AI outside the critical path: manual navigation, reporting, and resources must work without it.
- Do not log request bodies, AI descriptions, case descriptions, PINs, or safe contact numbers.
- Keep USSD stateless and idempotent per session so carrier retries cannot duplicate cases.
- Do not request GPS automatically; region selection is manual and optional.
- Do not send user text to an AI provider without consent and provider-policy review.
- Do not contact police, employers, or service providers automatically.
- Treat all resource entries as unverified unless source, date, and status prove otherwise.

## Deployment notes

- Production must use HTTPS, including the USSD webhook.
- Secrets belong in environment variables or a managed secret store. Rotate `PHONE_HMAC_SECRET` only with a migration plan, because it changes phone hashes.
- Admin write operations require authentication, role checks, and CSRF protection.
- Static frontend output can be hosted separately from the Django API if CORS and HTTPS are configured safely.
- Confirm carrier support for Amharic/Ethiopic USSD before advertising Amharic outside English fallback.
