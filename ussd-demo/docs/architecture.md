# Architecture

## Components

- **Static web page** (`web/`): phone simulator and case-worker dashboard. It can
  run with no backend (local demo) or connect to the server (live demo).
- **Shared USSD engine** (`web/ussd-engine.js`): pure, stateless menu logic. The
  browser and the server import the exact same file.
- **Express server** (`server/`): receives Africa's Talking USSD and SMS
  webhooks, stores cases, sends discreet SMS, and serves the admin feed.
- **JSON store** (`data/cases.json`): demo persistence. Not a production store.

## Data flow

### A report

1. Africa's Talking POSTs form fields to `/ussd`:
   `sessionId`, `serviceCode`, `phoneNumber`, `text`.
2. `server/routes/ussd.js` calls `handleUssd()` with the cumulative `text`.
3. On the consent screen the engine calls `deps.createCase(...)`.
4. `store.create()` generates an 8-digit code and stores the case. It is
   idempotent per `sessionId`, so AT retries cannot duplicate a case.
5. The server replies with `END ...case code...`.
6. If she consented, a discreet SMS is sent in the background and the raw number
   is discarded. Only `HMAC(phone)` is retained.

### A status check

1. She texts `STATUS 12345678`.
2. AT POSTs to `/sms`. The handler replies `200 OK` immediately.
3. The handler looks up the code, checks the phone hash if one exists, then sends
   the status as a new outbound SMS via the AT REST API.
4. AT message ids are recorded to ignore retries.

### A repeat

1. She dials again and chooses **2 Check or repeat**, then enters her code.
2. The engine shows a status `CON` screen with **1 Report it again**.
3. Confirming calls `deps.reportAgain(code)`, which verifies the phone hash when
   one exists, then reopens the case (`status = new`), sets `escalated = true`,
   increments `reportCount`, and updates `lastReportedAt`.
4. Repeat is idempotent per `sessionId`, so AT retries do not double-count.
5. No new case, no new code, no repeat SMS unless she asks for status by SMS.

### The dashboard

- Local mode reads synthetic cases from `localStorage`.
- Live mode logs in at `/api/admin/login`, then polls `/api/cases` with a bearer
  token. Status, department, retaliation and skip-48h call the admin endpoints.

## Trust boundaries

- The browser is untrusted. It never holds the AT API key or the phone HMAC
  secret.
- The admin token is short-lived (8 hours) and signed with `ADMIN_TOKEN_SECRET`.
- Africa's Talking is trusted only as a transport. It necessarily sees the phone
  number and the SMS text.
- The JSON store is plaintext on disk. It contains case metadata, not names or
  numbers.

## Why stateless USSD

Africa's Talking sends the full `text` chain on every request. The engine decides
the screen from that chain alone. This avoids session storage, survives restarts,
and lets the browser simulator use identical logic.

## Extending languages

Add a table like `EN`/`AM` in `web/ussd-engine.js` and a branch in `textFor()`.
Keep screens short: UCS-2 USSD may be limited to roughly 70 characters per
screen, and Ethiopic script is not GSM-7.
