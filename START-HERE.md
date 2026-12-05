# START HERE — Backend Developer: Platform & Staff

**Folder:** `04-Backend-Developer-Platform-Staff`
**You own:** Django configuration, health/category APIs, staff accounts and
applications, and the resource directory.

## Files in this folder

| Path | Purpose |
|---|---|
| `apps/api/config/` | Settings, root URLs, WSGI/ASGI, CORS/CSRF, logging, env |
| `apps/api/hear_me/categories.py` | Canonical support category IDs/labels |
| `apps/api/hear_me/core/` | `/api/health` and `/api/categories` |
| `apps/api/hear_me/staff/` | Staff accounts, applications, activation, audit, dashboard API |
| `apps/api/hear_me/resources/` | Resource directory, referrals, admin, migrations |
| `apps/api/tests/test_smoke.py`, `test_staff.py` | Platform and staff tests |
| `apps/api/manage.py`, `apps/api/requirements.txt` | Django entrypoint and Python deps |

No AI, complaints/case, USSD or frontend code is in this folder.

## Depends on (lives in other folders)

- Folder 03 → `hear_me/complaints/` models and services. Your staff views import
  them for case management and SLA escalation.
- Folder 05 → `scripts/`, `fixtures/resources.demo.json`, `.env.example`, docs.
- Folder 01 → AI URLs in `config/urls.py`; the AI app is optional to run.

## How to run

Use the merged/full project (this folder needs folder 03):

```powershell
# from the merged folder or ..\TISMA
pnpm setup
pnpm api:check
pnpm api:test
node scripts/manage.mjs test tests.test_staff
node scripts/manage.mjs test tests.test_smoke
node scripts/manage.mjs runserver
```

API: `http://localhost:8000`. Django admin: `http://localhost:8000/admin/`.

## Rules

- Staff endpoints enforce Django staff permissions server-side.
- Public and staff frontends are separate origins (5173 / 5174); configure CORS
  and CSRF for both.
- Store only the minimal case record; no names, raw phones, addresses, medical
  or perpetrator details.
- Never log request bodies, tokens, contact numbers or keys.
- Resource entries stay synthetic/demo-only until verified with source + date.
- Every schema change: migration + `docs/data-model.md` + shared types.
