# Demo Script

**Status:** Synthetic demo guide  
**Purpose:** Demonstrate Factory Voice and HEAR ME behavior without claiming real services or emergency access  

> [Project README](../README.md) · [SRS](SRS.md) · [Architecture](architecture.md) · [Documentation index](README.md)

## Purpose

Show that HEAR ME helps a user move from uncertainty to a survivor-controlled support pathway without forced disclosure, forced reporting, or automatic contact.

Use synthetic data only. Do not use real names, real phone numbers, real addresses, or unverified service claims.

## Demo flow

1. **Safe entry**
   - Open the app on a mobile viewport.
   - Show that no account is required.
   - Select language; use English unless reviewed Amharic is enabled.

2. **Privacy notice**
   - Explain that choices are optional.
   - Explain that the app does not automatically contact anyone.
   - Explain honestly that exit cannot erase all digital traces.

3. **Immediate safety pathway**
   - Select immediate safety.
   - Show brief, choice-based guidance.
   - Do not show a risk score or claim emergency response.

4. **Manual support selection**
   - Select medical care and legal assistance.
   - Show that the user can continue without describing what happened.

5. **Optional AI analysis**
   - Use a synthetic input, for example: "I was hurt and need a doctor."
   - Show the consent prompt and warning not to include identifying details.
   - Show structured suggestions.
   - Remove or reject one suggestion to demonstrate user control.

6. **Resource navigation**
   - Open matching demo resources.
   - Show `demo_only`, synthetic labels, and `last_verified: null`.
   - Explain that no contact is automatic.

7. **AI fallback**
   - Disable or time out the analyzer.
   - Show that manual categories and resources still work.

8. **Aftercare**
   - Choose aftercare options.
   - Show medical follow-up, psychosocial, legal information, accommodation, basic needs, economic support, and rights information.
   - Use an optional checklist only in memory.

9. **Safe exit**
   - Use exit/navigation control.
   - State clearly that it does not erase browser history, network logs, or device traces.

10. **Admin demonstration**
   - Log in as an authorized administrator.
   - Create or update a synthetic resource.
   - Mark it `needs_verification` or `demo_only`.
   - Never show private user disclosures to the admin.

## Demo messages to avoid

- "We detect GBV."
- "We know you are safe/unsafe."
- "We contacted help for you."
- "This shelter/hotline is verified." when it is demo-only.
- "Exit clears all traces."
- "You must report this."

## Recommended central message

> The moment a girl decides to seek help should not be the moment she faces another barrier.
