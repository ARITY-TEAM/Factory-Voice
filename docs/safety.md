# Safety

**Status:** Working prototype rules  
**Purpose:** Document survivor-centred safeguards and prohibited behavior  

> [Project README](../README.md) · [SRS](SRS.md) · [Security and Privacy](security-privacy.md) · [Validation](VALIDATION.md) · [Documentation index](README.md)

## Non-negotiable rules

- Do not require an account, real name, exact address, employer, or identity disclosure to explore support.
- Do not require the user to describe what happened.
- Do not require reporting, perpetrator identity, or authority contact.
- Never automatically call, SMS, message, email, or alert anyone.
- Do not assume family, partner, police, shelter, location, or phone is safe.
- Do not assume the user wants to leave immediately.
- Do not automatically request GPS.
- Do not send sensitive notifications, reminders, emails, or messages by default.
- Do not claim that exit erases browser history, network logs, or device traces.
- Do not invent providers, contacts, hotlines, addresses, eligibility, hours, or verification dates.
- Do not present demo-only data as verified or operational.

## Immediate danger pathway

The safety screen must be short and choice-based:

1. Ask whether the user may be in immediate danger without forcing disclosure.
2. Offer brief, general options such as moving to a safer place if possible, contacting a trusted person only if the user chooses, and seeking qualified emergency or medical help according to the user's situation.
3. Avoid saying any specific person, family member, police service, or shelter is automatically safe.
4. Do not produce a risk score or claim an accurate risk assessment.
5. Provide a visible exit and a way back to manual support navigation.

## Minor safeguarding

- A user under 18 must not be treated as an adult.
- Never route minors to adult employment or unsuitable accommodation services.
- Until an expert-reviewed pathway and verified partners exist, show only conservative general guidance and clearly labeled demo/unverified resources.
- Do not claim the prototype provides child-protection services.
- Escalation to real-world deployment requires qualified child-safeguarding review.

## AI boundaries

AI may only convert optional text into user-confirmable support categories and neutral next steps.

AI must not:

- diagnose trauma or medical conditions;
- determine whether someone is telling the truth;
- predict future violence;
- produce a definitive risk level;
- give legal conclusions or false legal advice;
- tell the user to confront an alleged abuser;
- tell the user to leave immediately without considering safety;
- demand more disclosure;
- invent services or contacts;
- contact or report anyone automatically.

Every AI suggestion must be marked unconfirmed until the user accepts it, and the user must be able to remove or reject it.

## Safe exit

The exit control must:

- be visible and reachable from key screens;
- clear in-memory selections where feasible;
- avoid sensitive labels on exit buttons where that could increase risk;
- honestly state that it cannot erase browser history, network logs, or device traces.

## Copy rules

Use simple, calm, non-judgmental language. Avoid blame, commands, threats, and assumptions. Do not say "you must report" or "this person is safe." Prefer "you can choose," "if it is safe for you," and "support options may include."

## Pre-deployment gate

Safety-sensitive wording and referral pathways require qualified GBV safeguarding review before real-world deployment. See [VALIDATION.md](VALIDATION.md).
