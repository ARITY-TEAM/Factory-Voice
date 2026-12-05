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
# AI Developer — Tasks

## Week 1
- [ ] Read `05-General-Project-Manager\docs\ai-module.md`, `safety.md`, `security-privacy.md`, `api-contract.md`.
- [ ] Run `tests.test_ai_module` from the merged/full project; record baseline.
- [ ] Confirm `AI_PROVIDER=mock` works with no network.
- [ ] Check no provider key or user text appears in errors/logs.

## Week 2 — safety and categories
- [ ] Run all AI scenarios from `docs/test-plan.md` with synthetic input.
- [ ] Test hallucinated category IDs are stripped; canonical names enforced.
- [ ] Test confidence only with a reason; urgent/disclaimer copy conservative.
- [ ] Add regression tests for each bug fixed.

## Week 3 — failure paths
- [ ] Test timeout, rate limit, auth failure, invalid JSON.
- [ ] Confirm manual report/support works when AI is down.
- [ ] Review audio size/format limits and unsupported-format error.
- [ ] Agree final `/api/ai/*` response shapes with Frontend.

## Week 4 — handover
- [ ] Update AI docs and manual test script (folder 05).
- [ ] Write synthetic AI demo flow.
- [ ] List open AI/provider risks for the Project Manager.

## Done
- [ ] AI tests pass; mock is default; no sensitive logging.
- [ ] Manual flows work with AI disabled.
# Backend Developer 1 (Cases & USSD) — Tasks

## Week 1
- [ ] Run `ussd-demo` locally; walk every menu branch in the simulator.
- [ ] Run `tests.test_complaints` in the merged/full project; record baseline.
- [ ] Read `ussd-demo/docs/ussd-flow.md` and `docs/api-contract.md`.
- [ ] Trace one full USSD session through `/api/ussd`.

## Week 2 — case lifecycle
- [ ] Test create → case code + PIN → track → status update.
- [ ] Test assignment, acknowledgement, escalation and SLA deadlines
      (4h emergency / 24h serious / 72h normal).
- [ ] Confirm phone HMAC only with follow-up consent; PIN hash only.
- [ ] Add regression tests for each bug fixed.

## Week 3 — USSD correctness
- [ ] Test cumulative `text` replay (`""`, `"1"`, `"1*2"`, ...).
- [ ] Test invalid input, abandoned session, duplicate callbacks.
- [ ] Confirm duplicate callbacks create exactly one case.
- [ ] Confirm status check exposes no sensitive data.
- [ ] Configure Africa's Talking sandbox and test end-to-end.

## Week 4 — hardening
- [ ] Keep `ussd-demo/web/ussd-engine.js` and
      `apps/api/hear_me/complaints/ussd_engine.py` menus in sync.
- [ ] Verify carrier UCS-2/Amharic behavior; keep Amharic gated.
- [ ] Update docs with Backend 2 and the PM.
- [ ] Write the demo script and provider risk list.

## Done
- [ ] Case + USSD tests pass; one session → one case.
- [ ] No raw phone numbers or sensitive data in storage/logs.
# Project Manager — Tasks

## Week 1 — scope
- [ ] Read `docs/SRS.md`, `VALIDATION.md`, `architecture.md`, `test-plan.md`, `demo-script.md`.
- [ ] Freeze target population, MVP features and explicit non-goals.
- [ ] Confirm the exact track requirement and record it.
- [ ] Answer open questions in `docs/VALIDATION.md`.
- [ ] Get each role's week-1 baseline (tests/builds run).

## Week 2 — validation
- [ ] Track shared changes: API contract, data model, category IDs, USSD engine.
- [ ] Verify every `fixtures/resources.demo.json` entry is synthetic and marked.
- [ ] Request safety / child-protection / language / AI-provider / privacy reviews.
- [ ] Start a risk log: owner, impact, mitigation, due date.
- [ ] Check no sensitive logging or browser storage.

## Week 3 — integration + demo
- [ ] Run the full app and execute `docs/demo-script.md`.
- [ ] Collect screenshots/evidence for report, track, support, staff, USSD.
- [ ] Rehearse with a fallback plan for API/AI/USSD failure.
- [ ] Confirm mobile demo and public/staff separation.
- [ ] Freeze scope and API shapes; bug fixes only after freeze.

## Week 4 — sign-off
- [ ] Complete `docs/VALIDATION.md` sign-off table (or mark blocking).
- [ ] Check all demo claims: prototype, synthetic, AI optional, USSD not live.
- [ ] Write final status: implemented / deferred / out of scope.
- [ ] Archive evidence in `artifacts/` and hand over.

## Weekly
- [ ] Stand-up per role: done, next, blocked.
- [ ] Update the status table.
- [ ] Confirm shared-file changes were reviewed by both owners.
- [ ] Re-run full setup once a week.

## Status table (copy)

| Role | This week | Next | Blocked by | Risk |
|---|---|---|---|---|
| AI | | | | |
| Frontend | | | | |
| Backend 1 | | | | |
| Backend 2 | | | | |
| PM | | | | |
