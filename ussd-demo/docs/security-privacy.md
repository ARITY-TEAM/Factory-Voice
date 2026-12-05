# Security and privacy

This is a demo, not a production survivor-safety system. The controls below are
deliberate, but the deployment is not hardened.

## What is stored

A case record contains:

- 8-digit code
- severity
- status, department, retaliation flag, escalation flag
- repeat count (`reportCount`) and last-report time
- consent flag
- timestamps
- `HMAC(phone)` only if consent was given
- the USSD `sessionId` for idempotency (never exposed by the API)

It does **not** contain names, raw numbers, addresses, free text, or a story.

## Phone numbers

- Raw numbers are never written to disk.
- `PHONE_HMAC_SECRET` keys the hash. A plain SHA-256 of a phone number is
  brute-forceable, so HMAC is required.
- The SMS is sent during the USSD session; the number is then discarded.
- If the secret changes, existing hashes no longer match. Set it once in `.env`.

## Repeats

- A repeat reopens the same case (`status = new`) and escalates it; it never
  silently merges into a resolved case.
- If a phone hash exists, only the same phone may add a repeat. A different
  phone is answered with "No case found".
- If she never consented, no hash exists, so the 8-digit code alone is enough to
  add a repeat. This is a known demo limitation.
- Repeat sessions are recorded only to make Africa's Talking retries idempotent.

## SMS

- The outbound message never mentions abuse, the factory, or the reason.
- It contains a reference code and the `STATUS` instruction.
- Inbound SMS replies are checked against the stored hash when present.
- AT message ids are recorded to ignore retries.

## Admin access

- `/api/cases` and all case writes require a bearer token.
- Tokens are HMAC-signed and expire after 8 hours.
- Login is rate-limited per IP.
- Change `ADMIN_PASSWORD` and `ADMIN_TOKEN_SECRET` before exposing the server.

## Transport and CORS

- Use HTTPS. ngrok provides it for the demo.
- CORS defaults to `*` because the dashboard is a static page and no cookies are
  used. Set `CORS_ORIGINS` to your page's origin for a tighter demo.

## Logging

- Request bodies are not logged.
- The dry-run SMS log masks the number and prints the message text only. Do not
  leave dry-run logs where the message could be sensitive.

## Known weaknesses

- The JSON store is unencrypted and not access-controlled at the OS level.
- Anyone with the 8-digit code can check status over USSD. The code is random
  but not a secret strong enough for a real system.
- If a case was created without consent, no phone hash exists, so the code alone
  is enough to check status by SMS.
- No audit log for who changed a case.
- No encryption at rest, no key rotation, no secure deletion.
- Africa's Talking and the carrier still see the phone number and SMS contents.
- A production system needs a real database, per-user admin accounts, audit
  trails, and a professional safety/legal review.

## Rules for the demo

- Use fake phone numbers only.
- Never enter real survivor data, names, or addresses.
- Do not claim the system is anonymous in an absolute sense; call it
  "no-name, no-raw-number by default".
