# Semuge — anonymous USSD intake + case dashboard

A small, self-contained demo of anonymous reporting over USSD/SMS, with an
admin-only dashboard. Built for an Africa's Talking sandbox demo.

This is **not** an emergency service. All demo data is synthetic. Never enter
real survivor information or real phone numbers.

## What is here

```
ussd-demo/
  server/
    index.js              Express app, CORS, static hosting
    config.js             .env loading and defaults
    auth.js               admin password + signed bearer token
    store.js              JSON persistence, idempotency, 48h escalation
    phone.js              number normalisation + keyed HMAC
    codes.js              8-digit numeric case codes
    africastalking.js     outbound SMS via AT REST API
    routes/
      ussd.js             POST /ussd  (Africa's Talking USSD callback)
      sms.js              POST /sms   (Africa's Talking SMS callback)
      cases.js            admin-only case feed and updates
      admin.js            POST /api/admin/login
  web/
    ussd-engine.js        THE menu logic, shared by browser and server
    app.js                phone simulator + dashboard
    index.html            demo page
    styles.css
  docs/
  .env.example
```

## Why this structure fixes the old inconsistencies

| Old problem | Fix here |
|---|---|
| Website and `server.js` had two copies of the menu | One `web/ussd-engine.js` imported by both |
| `fetch('/api/cases')` pointed at the static host | Dashboard takes a full backend URL and uses CORS |
| Alphanumeric `FV-1234` codes cannot be typed on USSD | 8-digit numeric codes, generated randomly |
| "Store only a hash" but also "send an SMS" | SMS is sent during the USSD session; only a keyed HMAC is kept, and only with consent |
| Public dashboard feed | `/api/cases` requires an admin bearer token |
| No write endpoints for the dashboard | `PATCH /api/cases/:code`, retaliation, skip-48h |
| Severity words varied | Canonical: `early`, `serious`, `emergency` |
| Department chart had no source | Department is assigned by the case worker, never asked over USSD |

## Quick start (local, no credentials)

Requires Node 18+.

```powershell
npm install
npm start
```

Open `http://localhost:3000`. The simulator and dashboard run on local data in
your browser. The server's `/ussd` endpoint uses the same engine.

Health check: `http://localhost:3000/api/health`.

## Demo against Africa's Talking

1. Copy the environment file and fill it in:

   ```powershell
   Copy-Item .env.example .env
   ```

   Set `AT_USERNAME=sandbox`, `AT_API_KEY=<your sandbox key>`, and change
   `ADMIN_PASSWORD`, `ADMIN_TOKEN_SECRET`, `PHONE_HMAC_SECRET`.

2. Start the server:

   ```powershell
   npm start
   ```

3. Expose it:

   ```powershell
   ngrok http 3000
   ```

4. In the Africa's Talking sandbox, create/edit the USSD service and point its
   callback to:

   ```text
   https://<your-ngrok-host>/ussd
   ```

   Point the incoming SMS callback to:

   ```text
   https://<your-ngrok-host>/sms
   ```

5. On the demo page, enable **Use live backend**, paste the ngrok base URL, enter
   the admin password, and click **Connect**.

6. Dial the service code in the Africa's Talking simulator, or use the on-page
   simulator in live mode.

> The sandbox may assign a different service code than `*712#`. Set
> `SERVICE_CODE` to match what you actually dial. A real Ethiopian short code is
> a separate commercial/carrier question for the organisers.

## USSD flow

```
Welcome
  1 English
  2 አማርኛ
        Main menu
          1 Report a concern -> urgency -> consent -> case code
          2 Check or repeat   -> 8-digit code -> status -> report again
          9 Switch language (menu screens only)
          0 Exit (any screen)
```

## Reporting the same case again

If the violence continues, she does not need a brand-new case. She chooses
**2 Check or repeat**, enters her code, and chooses **1 Report it again**. The
same case is reopened, marked escalated, and its repeat count increases. The
dashboard shows a `Reports xN` badge.

- Repeat is idempotent per USSD session, so retries do not double-count.
- If she consented to contact, only the same phone hash may add a repeat.
- The website has a one-tap **Report again** shortcut on the phone panel; it
  drives the same engine path (`2 -> code -> 1 -> 1`).

The engine replays the cumulative Africa's Talking `text` chain, so it needs no
server-side session store.

## API

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/ussd` | AT | USSD callback; returns `CON`/`END` text |
| POST | `/sms` | AT | SMS callback; replies to `STATUS <code>` |
| GET | `/api/health` | none | Non-sensitive health info |
| POST | `/api/admin/login` | password | Returns an 8-hour bearer token |
| GET | `/api/cases` | admin | Case feed without names/numbers |
| PATCH | `/api/cases/:code` | admin | Update status, department, retaliation, escalation |
| POST | `/api/cases/:code/retaliation` | admin | Flag retaliation (also escalates) |
| POST | `/api/cases/simulate/skip-48h` | admin | Demo helper for the SLA button |

The admin token is sent as `Authorization: Bearer <token>`.

## Privacy behaviour

- Raw phone numbers are never written to disk.
- A keyed HMAC (`PHONE_HMAC_SECRET`) is stored only when she consents to contact.
- The discreet SMS is sent immediately, then the number is discarded.
- Status SMS replies and repeat reports are checked against that hash when it
  exists.
- A repeat reuses the same case and never creates a second phone hash.
- Request bodies are not logged.
- The case feed has no names, numbers, or free-text story.

See `docs/security-privacy.md` for the limits.

## Known limits

- Amharic is Ethiopic script: USSD carriers may use UCS-2, which roughly halves
  screen length, or may not carry it at all. Test in the real simulator early.
- The Amharic strings need review by a native speaker.
- Afaan Oromoo and Tigrinya are not implemented yet; add them to the `AM`/`EN`
  tables in `web/ussd-engine.js` as a third and fourth language table.
- The data store is a JSON file for demo purposes, not a production database.
- ngrok's free URL changes on restart, which breaks saved webhook URLs.
