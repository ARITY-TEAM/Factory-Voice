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
