# START HERE — AI Developer

**Folder:** `01-AI-Developer`
**You own:** the optional AI subsystem only.

## Files in this folder

| Path | Purpose |
|---|---|
| `apps/api/hear_me/ai/` | Providers (mock/hasab/gemini), services (audio, language, understanding, safety, categories, orchestrator), serializers, views, URLs, exceptions |
| `apps/api/tests/test_ai_module.py` | AI test suite |
| `apps/api/hear_me/__init__.py`, `apps/api/tests/__init__.py` | Empty package markers (structure only) |

There is **no other code** in this folder.

## Depends on (lives in other folders)

- `04-Backend-Developer-Platform-Staff` → `apps/api/hear_me/categories.py`
  (support category IDs)
- `03-Backend-Developer-Cases-USSD` → `apps/api/hear_me/complaints/categories.py`
  (complaint category IDs)
- `05-General-Project-Manager` → `.env.example`, `docs/` (AI docs, contract,
  safety, security)
- Django settings/config live in folder 04.

## How to work / run

This is a module inside Django, so use the full project or the merge from the
top-level README:

```powershell
cd ..\..\TISMA
# copy your AI changes into the full project first
pnpm setup
node scripts/manage.mjs test tests.test_ai_module
```

Or merge all five folders (see `..\README.md`) and run tests there.

Keep `AI_PROVIDER=mock` for offline work. Live providers (`hasab`, `gemini`)
stay server-side; keys never go to the browser or logs.

## Non-negotiables

- AI suggestions are proposals until the user accepts them.
- Never invent category IDs, providers, contacts or availability.
- Provider failure → short safe fallback; manual flow keeps working.
- No audio, transcripts, descriptions, prompts or keys in logs.
- Amharic stays behind `ENABLE_AMHARIC=0` until reviewed.
