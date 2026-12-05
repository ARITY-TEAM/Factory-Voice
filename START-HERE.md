# START HERE — Backend Developer: Cases & USSD

**Folder:** `03-Backend-Developer-Cases-USSD`
**You own:** the Factory Voice case domain and all USSD/SMS channel behavior.

## Files in this folder

| Path | Purpose |
|---|---|
| `apps/api/hear_me/complaints/models.py` | Case and case-update models |
| `.../privacy.py` | Phone normalization / keyed HMAC helpers |
| `.../services.py` | Case creation, tracking, SLA escalation |
| `.../serializers.py`, `views.py`, `urls.py`, `admin.py` | Public/admin case API |
| `.../categories.py` | Complaint category IDs |
| `.../ussd_engine.py` | Django USSD menu state machine |
| `.../management/commands/seed_demo.py` | Demo login and sample cases |
| `.../migrations/` | Case database schema |
| `apps/api/tests/test_complaints.py` | Case + USSD tests |
| `ussd-demo/` | Complete standalone Node/Express USSD + SMS demo, phone simulator, admin view |

No config, staff, resources, AI or frontend code is in this folder.

## Depends on (lives in other folders)

- Folder 04 → `config/` (settings, URLs), `hear_me/categories.py`,
  `hear_me/resources/` (`CaseReferral`), `manage.py`, `requirements.txt`.
- Folder 05 → `scripts/`, `fixtures/`, `.env.example`, docs.
- Folder 04 also imports your `complaints` models/services for staff APIs.

## How to run

### USSD demo — runs by itself

```powershell
cd ussd-demo
npm install
npm start
```

Open `http://localhost:3000`. For Africa's Talking, copy `.env.example` to
`.env` and add sandbox credentials. Read `ussd-demo\README.md`.

### Django cases + USSD engine

Use the merged/full project (this folder needs folder 04):

```powershell
# from the merged folder or ..\TISMA
pnpm setup
node scripts/manage.mjs test tests.test_complaints
node scripts/manage.mjs runserver
```

## Rules

- One USSD session → at most one case (idempotent per provider session).
- Phone numbers: keyed HMAC only, and only with follow-up consent; never raw.
- PIN: hash only; never log or return it after creation.
- USSD status text must stay non-sensitive.
- No case descriptions/histories, names, addresses or medical data.
- Keep AI optional; case flow works without it.
- Amharic and live provider access stay unclaimed until reviewed/tested.
