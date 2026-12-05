# Backend Developer 2 (Platform & Staff) — Tasks

## Week 1
- [ ] Run `pnpm api:check`, `tests.test_smoke`, `tests.test_staff`; record baseline.
- [ ] Read `docs/data-model.md`, `docs/api-contract.md`, `docs/security-privacy.md`.
- [ ] Verify `/api/health` and `/api/categories`.
- [ ] Confirm staff endpoints reject anonymous and non-staff users.

## Week 2 — staff lifecycle
- [ ] Staff application → superuser approval → activation link → set password → sign in.
- [ ] Reject ordinary staff from reviewing applications.
- [ ] Verify audit records, session auth, CORS/CSRF for 5173 + 5174.
- [ ] Test permission boundaries across case management endpoints.

## Week 3 — resources and data model
- [ ] Test resource create/update/disable/verify with source + date.
- [ ] Confirm demo-only labelling and no invented contacts/addresses.
- [ ] Review migrations and model fields for data minimisation.
- [ ] Update `docs/data-model.md` and `docs/api-contract.md` for every change.

## Week 4 — hardening
- [ ] Test from an empty database: migrate + load fixtures + seed demo.
- [ ] Add rate limiting where missing; document deployment secrets.
- [ ] Review logging for request-body or sensitive-data leaks.
- [ ] Write the backend demo walkthrough for the PM.

## Done
- [ ] Checks and tests pass from a clean checkout.
- [ ] Staff permissions and cross-origin auth verified.
- [ ] No sensitive data in models, admin, logs or responses.
