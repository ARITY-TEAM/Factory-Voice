# Validation

**Status:** Working validation gates  
**Purpose:** Record prototype assumptions, required reviews, open questions, and deployment sign-off  

> [Project README](../README.md) · [SRS](SRS.md) · [Safety](safety.md) · [Security and Privacy](security-privacy.md) · [Documentation index](README.md)

## Status

This document tracks what must be validated before the prototype is treated as a real support service. Draft 1.1 is a prototype concept, not a deployment approval.

## Prototype-safe assumptions

Only the following are acceptable for the hackathon prototype:

- Use synthetic resource-directory entries labeled `demo_only`.
- Use a mock analyzer by default, or an approved provider with synthetic test inputs only.
- Use English as the default MVP language; enable Amharic only after fluent and safety-sensitive review.
- Keep selections, optional descriptions, and checklists in browser memory only.
- Show conservative general guidance for possible immediate danger; do not claim emergency response.
- Do not claim a real child-protection pathway unless qualified reviewers and verified partners confirm it.
- Do not route minors to adult employment or unsuitable accommodation services.

## Required before real-world deployment

| Area | Validation needed | Evidence required |
|---|---|---|
| Target population | Confirm rural girls generally or a narrower migrated-user group | Mentor/organizer decision record |
| Track alignment | Confirm exact hackathon Track 1 wording | Organizer confirmation |
| Service directory | Verify real services, eligibility, coverage, contacts, hours, source, and date | Source links/records and review sign-off |
| Safeguarding | Review all safety wording and pathways | Qualified GBV safeguarding reviewer sign-off |
| Child protection | Define and verify an age-appropriate pathway | Child-protection expert and partner confirmation |
| Language | Review Amharic and any other translations | Fluent reviewer plus safety-sensitive wording review |
| AI provider | Review retention, data use, regional limits, and prompt guardrails | Provider policy review and approval |
| Legal/medical wording | Prevent false advice and unsupported claims | Professional or qualified reviewer sign-off |
| Privacy | Confirm no sensitive logs, storage, analytics, or notifications | Privacy test results |
| Operations | Define what happens when a service is unavailable | Verified fallback policy |

## Open questions

1. Who is the final target population?
2. What is the exact Track 1 requirement?
3. Which real services can be verified, and who owns verification?
4. Who reviews child-safeguarding and GBV safety language?
5. Is Amharic ready for supported screens?
6. Is an AI provider approved for sensitive text, or will the demo use the mock analyzer?
7. What regions and categories are in the MVP directory?
8. What is the safe-exit behavior on shared or monitored devices?

## Validation checklist

- [ ] Product name, scope, and target population frozen.
- [ ] All demo resources labeled synthetic and non-operational.
- [ ] Real service data has source and verification date before being marked verified.
- [ ] Safety copy reviewed.
- [ ] Minor pathway reviewed or explicitly disabled as a real referral pathway.
- [ ] AI output tested against harmful-output cases.
- [ ] No sensitive request-body logging confirmed.
- [ ] Mobile, low-bandwidth, keyboard, and screen-reader checks completed.
- [ ] Team agrees which features are implemented, deferred, or out of scope.

## Sign-off record

| Area | Reviewer | Date | Status | Evidence |
|---|---|---|---|---|
| Safeguarding | TBD | TBD | Pending | TBD |
| Child protection | TBD | TBD | Pending | TBD |
| Resource verification | TBD | TBD | Pending | TBD |
| Language review | TBD | TBD | Pending | TBD |
| AI provider review | TBD | TBD | Pending | TBD |
| Privacy/security review | TBD | TBD | Pending | TBD |
