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
