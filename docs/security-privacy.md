# Security and Privacy

**Status:** Working prototype requirements  
**Purpose:** Define data minimization, access control, logging, transport, USSD, and AI privacy requirements  

> [Project README](../README.md) · [SRS](SRS.md) · [Safety](safety.md) · [Validation](VALIDATION.md) · [Documentation index](README.md)

## Data minimization

Factory Voice stores only the minimal operational case record needed to follow up a report. HEAR ME support navigation remains separate and does not require a case record.

The Django database may contain:

- resource-directory entries;
- administrator accounts, roles, and permissions;
- minimal Factory Voice case records (case code, category, status, priority, channel, timestamps, report count, escalation);
- case-update notes written by case workers;
- operational health/metadata needed to run the service.

The system must not store by default:

- survivor names, perpetrator identities, employer names, or exact addresses;
- raw USSD phone numbers;
- private medical records or full narrative case histories;
- AI summaries;
- persistent AI conversations;
- recovery checklists.

Consented contact material is limited to:

- a keyed HMAC of a USSD phone number when SMS or call follow-up is requested;
- a safe contact number entered on the website when the worker explicitly chooses confidential SMS or call follow-up.

Safe contact numbers must be access-controlled, must not be used for identity verification, and must not be written to logs.

## Case codes and PINs

- Case codes are 8 digits so they can be entered on a USSD handset.
- The website requires both the case code and the 4-digit PIN.
- Only a password hash of the PIN is stored.
- The USSD status check intentionally shows only non-sensitive status text.
- Anyone with the case code can check limited status over USSD; the prototype must not claim the code alone proves identity.

## Frontend state

- Keep selected categories, optional descriptions, case codes, and checklists in browser memory only.
- Do not write sensitive state to local storage, session storage, cookies, or analytics.
- Clear in-memory state on reload and safe exit where feasible.
- Avoid sensitive page titles, URLs, and notifications.

## Logging and monitoring

- Do not log request bodies for `/api/analyze-support`, `/api/complaints`, or `/api/ussd`.
- Do not log free-text descriptions, selected categories, case codes, PINs, safe contact numbers, or inferred needs.
- Health and operational logs may record non-sensitive status information only.
- Error reports must not include user text or sensitive selections.

## Access control

- Public complaint, lookup, category, and USSD endpoints require no account.
- Case creation and USSD intake are rate-limited in production and protected from trivial abuse.
- Admin complaint and resource endpoints require Django authentication and staff/superuser permission.
- Admin write operations require CSRF protection.
- Case workers see only the operational record needed to follow up, not a full survivor history.

## Transport and secrets

- Production must use HTTPS, including the USSD webhook.
- Store secrets in environment variables or a managed secret store.
- Do not commit API keys, database credentials, admin credentials, or `PHONE_HMAC_SECRET`.
- Rotate `PHONE_HMAC_SECRET` only with a migration plan because it changes stored phone hashes.
- Configure security headers and safe cookie settings through Django.

## USSD privacy

- Africa's Talking and the mobile carrier still see the phone number and session metadata.
- The application must not persist the raw USSD phone number.
- Use `PHONE_HMAC_SECRET` so a stolen database cannot be brute-forced into phone numbers as easily as a plain hash.
- USSD session metadata is used for idempotent retries and is not exposed publicly.
- Amharic text is Ethiopic script; confirm carrier UCS-2 support before relying on it.

## AI privacy

- The frontend must ask for explicit consent before sending text to the AI analyzer.
- The UI must warn users not to include names, locations, contact details, or identifying details.
- The mock analyzer should be used unless a provider's retention and data-use policy has been reviewed.
- AI requests must be stateless and must not be retained in application logs.
- AI is never required to report a problem or check a case.

## Safe exit limitations

The safe exit control cannot guarantee removal of browser history, network logs, ISP records, or device traces. The product must say this honestly.

## Verification checks

- [ ] The complaint model contains only the minimal operational fields listed above.
- [ ] No raw USSD phone number is stored.
- [ ] PINs are stored only as password hashes.
- [ ] Request-body logging is disabled for complaint, lookup, USSD, and AI endpoints.
- [ ] Browser storage contains no disclosures, case codes, PINs, or checklists.
- [ ] Admin complaint and resource APIs reject unauthenticated and non-staff users.
- [ ] Production uses HTTPS and managed secrets.
- [ ] AI provider review is complete before real text is sent.
