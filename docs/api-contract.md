# API Contract

**Status:** Working implementation contract  
**Purpose:** Document request and response shapes for public, staff, USSD, resource, and AI endpoints  

> [Project README](../README.md) · [Architecture](architecture.md) · [Data Model](data-model.md) · [Documentation index](README.md)

Base path: `/api`. Requests and responses use JSON unless noted. Authentication rules are called out per endpoint.

## Factory Voice public endpoints

### `POST /complaints`

Create a web report. No account is required.

Request:

```json
{
  "category": "sexual_harassment",
  "description": "Optional short description without identifying details.",
  "identity": "anonymous",
  "contact_method": "none",
  "safe_contact": "",
  "immediate_danger": false,
  "language": "en"
}
```

Response `201`:

```json
{
  "case_code": "12345678",
  "pin": "1234",
  "status": "submitted",
  "status_display": "Submitted",
  "priority": "serious",
  "channel": "web"
}
```

Rules:

- `category` must be one of the Factory Voice category IDs in [data-model.md](data-model.md).
- `contact_method` of `sms` or `call` requires `identity` = `confidential` and a non-empty `safe_contact`.
- Anonymous reports discard any supplied `safe_contact`.
- `immediate_danger=true` creates an `emergency` case and escalates immediately.
- The raw PIN is returned once and is never stored.

### `POST /complaints/lookup`

Look up a case with the case code and PIN.

Request:

```json
{
  "case_code": "12345678",
  "pin": "1234"
}
```

Response `200`:

```json
{
  "case_code": "12345678",
  "category": "sexual_harassment",
  "category_display": "Sexual harassment",
  "status": "submitted",
  "status_display": "Submitted",
  "priority": "serious",
  "priority_display": "Serious",
  "escalated": false,
  "report_count": 1,
  "created_at": "2026-01-01T00:00:00Z",
  "updated_at": "2026-01-01T00:00:00Z",
  "message": "Your report was received. A case worker will review it."
}
```

A wrong code or PIN returns `404` with `{"error": "not_found"}`. Do not reveal which value was wrong.

### `GET /complaints/categories`

Returns the Factory Voice complaint categories.

```json
{
  "categories": [
    {"id": "sexual_harassment", "display_name": "Sexual harassment"}
  ]
}
```

### `POST /ussd`

Africa's Talking-style USSD callback.

Request fields (form or JSON):

- `sessionId`
- `phoneNumber`
- `text` — cumulative menu chain, for example `1*1*1*1*1`

Response is `text/plain` beginning with `CON` for a continuing menu or `END` for a final response.

USSD chains:

- `1` — English main menu.
- `2` — Amharic main menu.
- `1*1*1*1*1` — English, report, sexual harassment, immediate danger yes, anonymous.
- `1*2*<case_code>` — English, check a case.
- `1*2*<case_code>*1*1` — report the same case again and escalate.

USSD creation is idempotent per `sessionId`: retries from the carrier return the existing case rather than creating a duplicate.

## Staff application and administration endpoints

Public, rate-limited endpoints:

- `POST /staff/applications` — submit a staff application.
- `POST /staff/applications/status` — check status with the application reference and status token.
- `POST /staff/activate` — activate an approved account with a time-limited activation token.

Superuser-only endpoints:

- `GET /staff/applications/review`
- `GET /staff/applications/<reference>`
- `POST /staff/applications/<reference>/approve`
- `POST /staff/applications/<reference>/deny`
- `GET /staff/accounts`
- `PATCH /staff/accounts/<user_id>`
- `GET /staff/audit`

Authenticated staff endpoints include:

- `GET /staff/profile`
- `GET /staff/insights`
- Existing `/admin/complaints` case-management endpoints.

Prospective staff submit an application without creating an active account. A superuser reviews the application and may approve or deny it; approval creates an inactive caseworker account and returns a one-time, 24-hour activation token. The superuser shares the activation link privately with the applicant, who sets a password before the account becomes active. Superusers can regenerate a link if it expires or is lost. Application-status and activation tokens are stored only as SHA-256 hashes. Ordinary staff cannot access superuser-only endpoints.

## HEAR ME support endpoints

### `POST /analyze-support`

Called only when the user provides optional text and explicitly consents to AI processing.

Request:

```json
{
  "language": "en",
  "description": "Synthetic test input only",
  "consent_to_ai_processing": true
}
```

Response:

```json
{
  "support_needs": ["safe_accommodation", "immediate_safety"],
  "urgency_indicators": ["reported_threat", "no_safe_place"],
  "barriers": ["lack_of_accommodation"],
  "suggested_next_steps": [
    "Explore safe accommodation resources",
    "Review safety options"
  ],
  "requires_user_confirmation": true,
  "manual_fallback_available": true
}
```

Rules:

- `support_needs` must use stable category IDs from [data-model.md](data-model.md).
- All suggestions are unconfirmed until the user reviews them.
- Invalid, unavailable, or timed-out AI must not break manual navigation.
- The backend must not echo or log sensitive description text.

For the full AI subsystem endpoints (`GET /api/ai/status`, `POST /api/ai/transcribe`, `POST /api/ai/translate`, `POST /api/ai/analyze`) and provider integration details, see [ai-module.md](ai-module.md).

### `GET /resources`

Filters:

- `category` — stable category ID.
- `region` — manually selected region string.
- `verification_status` — `verified`, `needs_verification`, `demo_only`, or `disabled`.

Resources must be filtered to active entries. Demo-only entries must be visibly labeled and must not be presented as verified.

### `GET /categories`

Returns the canonical HEAR ME support category list with stable IDs and safety-reviewed display text where available.

### `GET /health`

Returns non-sensitive service health information.

## Staff session endpoints

The staff dashboard is served separately from the public reporting frontend (port `5174` in local development; public frontend uses port `5173`). It uses Django session authentication. Configure both frontend origins in `DJANGO_CORS_ALLOWED_ORIGINS` and `DJANGO_CSRF_TRUSTED_ORIGINS`. Credentialed CORS responses are limited to configured origins. Frontend separation is not an authorization boundary: staff APIs must continue to enforce Django staff permissions.

- `GET /auth/csrf` — returns a CSRF token and sets the CSRF cookie.
- `POST /auth/login` — accepts `{"username": "...", "password": "..."}`; only staff accounts can sign in.
- `GET /auth/me` — returns `authenticated`, `is_staff`, and the username for an authenticated staff user. Anonymous users receive `authenticated: false`.
- `POST /auth/logout` — signs out the staff session and requires the CSRF token.

The complaint and resource admin endpoints remain protected independently by staff permissions. Do not treat frontend navigation visibility as authorization.

## Staff-only complaint endpoints

Staff endpoints require Django session authentication, `is_staff`, and CSRF protection for write operations.

- `GET /api/admin/complaints`
- `GET /api/admin/complaints/{case_code}`
- `PATCH /api/admin/complaints/{case_code}`

List filters: `status`, `channel`, and `escalated=true`.

`PATCH` request:

```json
{
  "status": "acknowledged",
  "assigned_to": "worker-1",
  "escalated": true,
  "note": "Contacted the worker through a peer representative."
}
```

All fields are optional. Every accepted change is recorded as a `CaseUpdate`.

## Staff-only resource endpoints

Admin endpoints require Django session authentication, staff/superuser permission, and CSRF protection for write operations.

- `GET /api/admin/resources`
- `POST /api/admin/resources`
- `GET /api/admin/resources/{id}`
- `PATCH /api/admin/resources/{id}`
- `DELETE /api/admin/resources/{id}`
- `POST /api/admin/resources/{id}/verify`
- `POST /api/admin/resources/{id}/disable`

Django admin may be used for internal directory maintenance instead of, or alongside, these endpoints.

## Explicit exclusions

There is no endpoint to save full survivor histories, AI summaries, medical records, or recovery checklists. The complaint endpoints store only the minimal operational case record described in [data-model.md](data-model.md).
