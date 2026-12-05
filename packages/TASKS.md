# Frontend Developer — Tasks

## Week 1
- [ ] Run typecheck + both builds from the merged/full project.
- [ ] Smoke-test every route at 5173 (public) and 5174 (staff).
- [ ] Read `docs/api-contract.md`, `docs/safety.md`, `docs/security-privacy.md`.
- [ ] Confirm public navigation has no staff login link.

## Week 2 — public flows
- [ ] Report wizard: validation, keyboard flow, case code + PIN receipt.
- [ ] Track case: code + PIN errors, non-sensitive status text.
- [ ] Support explorer: manual categories work with AI off; demo data marked.
- [ ] AI result card: accept/reject, loading, timeout, error states.
- [ ] Safe exit: honest copy; test on mobile.
- [ ] Accessibility: labels, focus order, contrast, screen-reader names.

## Week 3 — staff flows
- [ ] Sign-in, application, activation and dashboard against the real API.
- [ ] Case list/detail, assignment, status, notes, escalation states.
- [ ] Session/auth errors and role restrictions.
- [ ] Empty, loading and API-down states for every screen.

## Week 4 — hardening
- [ ] Confirm no sensitive browser storage or logging.
- [ ] Test 390px, 768px, 1440px widths and low bandwidth.
- [ ] Align `packages/shared` types with Backend before freeze.
- [ ] Screenshot final flows for the PM.

## Done
- [ ] Typecheck and both builds pass.
- [ ] Flows work against the live API and degrade gracefully.
- [ ] No sensitive persistence.
