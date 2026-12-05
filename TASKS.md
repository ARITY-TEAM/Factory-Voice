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
