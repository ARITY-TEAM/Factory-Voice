# START HERE — General / Project Manager

**Folder:** `05-General-Project-Manager`
**You own:** everything general that no code folder owns: documentation,
validation, evidence, demo data and root project configuration.

## Files in this folder

| Path | Purpose |
|---|---|
| `README.md` | The normal project README (overview, setup, rules) |
| `docs/` | SRS, architecture, API contract, data model, test plan, safety, security/privacy, validation, demo script, project structure, AI docs |
| `artifacts/` | Screenshots and flow summaries (report, support, wizard, channels, audit) |
| `fixtures/` | `resources.demo.json` synthetic directory data |
| `scripts/` | Root Node scripts: `setup.mjs`, `dev.mjs`, `manage.mjs`, `lib.mjs` |
| `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` | Root workspace config |
| `.env.example` | Environment template |
| `.editorconfig`, `.gitignore`, `LICENSE` | Project housekeeping |
| `TASKS.md` | Your checklist |

No application source (Python/React) is in this folder.

## Team map

| Folder | Person | Deliverable |
|---|---|---|
| `01-AI-Developer` | AI Developer | Optional AI analysis |
| `02-Frontend-Developer` | Frontend Developer | Public site + staff dashboard |
| `03-Backend-Developer-Cases-USSD` | Backend 1 | Cases + USSD/SMS |
| `04-Backend-Developer-Platform-Staff` | Backend 2 | Platform, staff, resources |
| `05-General-Project-Manager` | You | Docs, validation, demo, coordination |

## Your job

- Freeze scope, target population and MVP feature list.
- Complete `docs/VALIDATION.md` gates and collect sign-offs.
- Verify every resource entry is synthetic until sourced and dated.
- Track cross-folder changes: `docs/api-contract.md`, `docs/data-model.md`,
  shared category IDs, `ussd_engine.py`.
- Own `docs/demo-script.md`, rehearsal, screenshots and final handover.
- Keep status: done / next / blocked / risk per role.

## Running the full app

The runnable full project is `..\..\TISMA`, or merge the five folders using the
root `..\README.md`. From the merged/full project:

```powershell
pnpm setup
pnpm start
pnpm api:test
pnpm typecheck:web
```

## Rules

- Prototype: never claim emergency, verified or clinical/legal service.
- Demo data is synthetic and must stay labelled.
- No real contacts, addresses or survivor details in fixtures.
- No sensitive logging, storage or analytics.
- AI is optional; manual flows must work without it.
