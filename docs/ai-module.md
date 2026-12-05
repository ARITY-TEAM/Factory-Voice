# Factory Reset — AI Module Documentation

## Overview

The Factory Reset AI subsystem adds optional voice-based input, natural-language situation understanding, bilingual translation (Amharic and English), safety assessment, and category recommendation to the existing **Factory Voice (HEAR ME)** platform.

Key design guarantees:
- **Zero separate demo app**: Integrated directly into the existing Support Explorer (`#support`) and Report Form (`#report`) workflows.
- **Server-side API key protection**: Provider requests originate from the Django backend. `HASAB_API_KEY` and `GEMINI_API_KEY` are never exposed to the browser.
- **Human-in-the-loop**: AI suggestions are unconfirmed until the user explicitly chooses **Accept**.
- **Privacy by design**: Explicit consent is required before sending audio or text; request bodies, transcripts, descriptions, and API keys are never logged.
- **Reliable fallback**: If the configured provider is unconfigured, slow, rate-limited, or unavailable, the user's original input is preserved and manual reporting/category browsing continues to work normally.

---

## Architecture

```mermaid
flowchart LR
    U[User Browser: React UI] -->|Voice / Text + Consent| API[Django REST API /api/ai/* & /api/analyze-support]
    API --> S1[AudioTranscriptionService]
    API --> S2[LanguageService]
    API --> S3[ScenarioAnalysisOrchestrator]
    S3 --> S2
    S3 --> S4[SituationUnderstandingService]
    S3 --> S5[CategoryRecommendationService]
    S3 --> S6[SafetyAssessmentService]
    S5 -->|Source of Truth| CAT[(Canonical Category Catalogs)]
    S1 & S2 & S4 --> P[AIProvider Interface]
    P --> H[HasabAIProvider]
    P --> G[GeminiAIProvider]
    P --> M[MockAIProvider]
    H -->|HTTPS + Bearer HASAB_API_KEY| HASAB[Hasab AI API: https://api.hasab.ai/api]
    G -->|HTTPS + x-goog-api-key| GEMINI[Google Gemini API]
```

### Module Layout (`apps/api/hear_me/ai/`)

| File / Package | Responsibility |
|---|---|
| `exceptions.py` | Typed error classes (`AIAuthenticationError`, `AIRateLimitError`, `AITimeoutError`, `AIProviderUnavailableError`, `AIInvalidResponseError`, `AIUnsupportedAudioError`, etc.) with safe user messages and HTTP status codes. |
| `providers/base.py` | Abstract `AIProvider` interface (`transcribe_audio`, `translate`, `chat`) so providers can be swapped without rewriting services or views. |
| `providers/hasab.py` | `HasabAIProvider` adapter calling `POST /v1/upload-audio`, `POST /v1/translate`, and `POST /v1/chat`, with timeout handling, status mapping, and bounded transient retries. |
| `providers/gemini.py` | `GeminiAIProvider` adapter using Gemini `generateContent` for inline audio transcription, text translation, and JSON situation analysis. |
| `providers/mock.py` | `MockAIProvider` for offline development and baseline tests when `AI_PROVIDER=mock`. |
| `providers/factory.py` | Resolves `AI_PROVIDER` (`mock`, `hasab`, or `gemini`). |
| `services/audio.py` | Validates audio size (<= 10 MB), emptiness, and format (`.mp3`, `.wav`, `.m4a`, `.webm`, `.ogg`) before calling transcription. |
| `services/language.py` | Normalizes `en`/`eng` and `am`/`amh`, detects `eng` / `amh` / `mixed` script ratios, and runs translation while preserving `originalText`. |
| `services/understanding.py` | Builds safety-bounded prompts for provider chat and safely extracts structured JSON. |
| `services/categories.py` | Validates every suggested `categoryId` against `hear_me.categories.CATEGORY_LABELS` (support) or `hear_me.complaints.categories.COMPLAINT_CATEGORY_LABELS` (complaint), strips hallucinated IDs, enforces canonical names, and only keeps `confidence` when accompanied by a reason. |
| `services/safety.py` | Detects urgent/unsafe indicators (English and Amharic), enforces conservative `riskLevel` (`low`, `medium`, `high`, `urgent`), strips unsafe/clinical/legal/guaranteed-availability claims, and adds clear safety disclaimers. |
| `services/orchestrator.py` | Coordinates the end-to-end pipeline and builds non-fabricated fallback responses on provider failure. |
| `serializers.py`, `views.py`, `urls.py` | DRF request validation, rate throttling, and HTTP endpoints. |

---

## Gemini API Integration

The Gemini adapter calls `POST /v1beta/models/{model}:generateContent` over HTTPS and sends the key in the `x-goog-api-key` header. The default model is `gemini-3.6-flash`, which accepts audio and text input. Audio is base64-encoded into an inline request part; the backend enforces the configured 10 MB upload limit before sending it. Translation and situation analysis use text generation through the same provider.

The adapter requests JSON output for situation analysis, does not retry audio uploads, and retries only bounded transient failures for text requests. Provider error bodies and API keys are not logged or returned to the browser. Review Google’s data-use terms before sending real report content; use synthetic data for testing.

---

## Hasab AI Integration

Base URL: `https://api.hasab.ai/api` (documentation: https://developer.hasab.ai/)

| Capability | Hasab Endpoint | Content-Type | Language Codes |
|---|---|---|---|
| Speech-to-text | `POST /v1/upload-audio` | `multipart/form-data` (`audio`, `source_language`, `timestamp`, `translate`, `summarize`, `diarize`) | `amh`, `eng` |
| Translation | `POST /v1/translate` | `application/json` (`text`, `source_language`, `target_language`) | `amh`, `eng` |
| Situation understanding | `POST /v1/chat` | `application/json` (`message`, `model`, `temperature`, `max_tokens`) | Prompts in English/Amharic |

### Resilience & Security Controls
- **No frontend secrets**: `HASAB_API_KEY` is read exclusively in Django settings.
- **Timeouts**: Configured via `HASAB_TIMEOUT_SECONDS` (default `15`).
- **Bounded retries**: Transient `429`, `502`, `503`, `504`, and connection resets retry up to `HASAB_MAX_RETRIES` (default `2`) with exponential backoff for `/v1/translate` and `/v1/chat`. Authentication (`401`/`403`), quota (`402`), validation (`422`), and large audio uploads (`POST /v1/upload-audio`) are not blindly retried.
- **Throttling**: Per-endpoint DRF `AnonRateThrottle` limits (`ai_analyze`, `ai_transcribe`, `ai_translate`).

---

## Environment Variables

Add to `.env` (see `.env.example` for template; never commit real keys):

```ini
AI_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-api-key
GEMINI_API_BASE_URL=https://generativelanguage.googleapis.com/v1beta
GEMINI_MODEL=gemini-3.6-flash
GEMINI_TIMEOUT_SECONDS=45
GEMINI_MAX_RETRIES=2
AI_MAX_AUDIO_BYTES=10485760
AI_ANALYZE_THROTTLE=30/min
AI_TRANSCRIBE_THROTTLE=20/min
AI_TRANSLATE_THROTTLE=30/min
```

To use Hasab instead, set `AI_PROVIDER=hasab` and configure `HASAB_API_KEY`. Set `AI_PROVIDER=mock` for deterministic offline development without a provider key. Keep all real keys in the ignored local `.env`, never in source control or frontend variables.

---

## Backend API Endpoints

### 1. `GET /api/ai/status`
Returns non-sensitive AI readiness metadata.

Response `200`:
```json
{
  "provider": "gemini",
  "configured": true,
  "supportedLanguages": ["eng", "amh"],
  "supportedAudioFormats": ["mp3", "wav", "m4a", "webm", "ogg"],
  "manualFallbackAvailable": true
}
```

### 2. `POST /api/ai/transcribe`
Content-Type: `multipart/form-data`
- `audio`: audio file (`.mp3`, `.wav`, `.m4a`, `.webm`, `.ogg`, max 10 MB)
- `source_language`: `auto` | `eng` | `amh` (or `en` | `am`)
- `consent_to_ai_processing`: `true` (required)

Response `200`:
```json
{
  "transcription": "My supervisor withheld my wages.",
  "detectedLanguage": "eng",
  "provider": "hasab",
  "editable": true
}
```

### 3. `POST /api/ai/translate`
Content-Type: `application/json`
```json
{
  "text": "ሐኪም ማየት እፈልጋለሁ",
  "source_language": "auto",
  "target_language": "eng",
  "consent_to_ai_processing": true
}
```

Response `200`:
```json
{
  "originalText": "ሐኪም ማየት እፈልጋለሁ",
  "sourceLanguage": "amh",
  "targetLanguage": "eng",
  "translatedText": "I want to see a doctor",
  "provider": "hasab",
  "translationSkipped": false
}
```

### 4. `POST /api/ai/analyze` (and `POST /api/analyze-support`)
Content-Type: `application/json`
```json
{
  "text": "My employer withheld my wages and threatened me tonight.",
  "language": "auto",
  "preferred_response_language": "eng",
  "category_domain": "support",
  "include_translation": true,
  "consent_to_ai_processing": true
}
```

Response `200`:
```json
{
  "originalText": "My employer withheld my wages and threatened me tonight.",
  "detectedLanguage": "eng",
  "translatedText": "...",
  "responseLanguage": "eng",
  "situationSummary": "...",
  "identifiedNeeds": ["immediate safety", "worker rights"],
  "suggestedCategories": [
    {
      "categoryId": "immediate_safety",
      "categoryName": "Immediate safety",
      "reason": "Immediate threat reported tonight.",
      "confidence": 0.92,
      "isPrimary": true
    }
  ],
  "riskLevel": "urgent",
  "safetyGuidance": "...",
  "response": "...",
  "requiresClarification": false,
  "clarificationQuestion": "",
  "provider": "hasab",
  "providerAvailable": true,
  "fallbackUsed": false,
  "support_needs": ["immediate_safety"],
  "urgency_indicators": ["possible_immediate_danger"],
  "barriers": [],
  "suggested_next_steps": ["Review immediate safety options"],
  "requires_user_confirmation": true,
  "manual_fallback_available": true
}
```

Note: `POST /api/analyze-support` preserves full backwards compatibility (accepts `description` and always returns `200` with `manual_fallback_available: true` even when the AI provider is down), while `POST /api/ai/analyze` returns `429`/`503`/`504` with `{error, message, retryable, manualFallbackAvailable, fallback}` on external failures.

---

## Frontend Integration Points

- `apps/web/src/aiApi.ts`: Frontend client calling `/api/ai/transcribe`, `/api/ai/translate`, and `/api/ai/analyze` with structured error parsing; audio transcription has a 60s timeout.
- `apps/web/src/components/VoiceRecorderInput.tsx`: Browser `MediaRecorder` microphone capture + audio file upload fallback, recording timer, permission/empty/format error handling, transcription preview, and editable `<textarea>`.
- `apps/web/src/components/AiAnalysisResult.tsx`: Displays detected/response language badges, optional translation toggle, safety/urgency alerts, situation summary, clarification prompts, and suggested categories with `Accept` / `Dismiss` buttons plus retry handling.
- `apps/web/src/components/SupportExplorer.tsx`: Integrates voice input, Amharic/English translation helper, and AI suggestions directly into the existing support category & resource directory workflow.
- `apps/web/src/components/ReportForm.tsx`: Integrates optional voice input & AI complaint-category suggestion into the anonymous/confidential report flow without blocking manual submission.

---

## Local Setup & Testing

```powershell
# From TISMA/
pnpm setup
pnpm start
```

Automated checks (AI unit/API tests use mocked provider HTTP responses):
```powershell
# Backend Django checks & tests
pnpm api:check
pnpm api:test

# Run AI module tests specifically
python apps/api/manage.py test tests.test_ai_module --verbosity=2

# Frontend typecheck & production build
pnpm typecheck:web
pnpm build:web
```

See [ai-manual-testing.md](ai-manual-testing.md) for live provider testing with synthetic input.

---

## Adding Another Provider

1. Create a new provider class (e.g., `apps/api/hear_me/ai/providers/custom.py`) inheriting from `AIProvider` (`providers/base.py`) and implementing `is_configured()`, `transcribe_audio()`, `translate()`, and `chat()`.
2. Register the new provider name in `providers/factory.py` inside `get_ai_provider()`.
3. Set `AI_PROVIDER=<your-provider>` in `.env`.
4. None of the domain services (`audio.py`, `language.py`, `understanding.py`, `categories.py`, `safety.py`, `orchestrator.py`), API views, or frontend components need to change.

---

## Known Limitations

- Mixed Amharic-English detection uses Unicode Ethiopic vs. Latin character ratios; Latin-script Amharic transliteration ("Fidel in Latin") is treated as Latin/`eng` unless the user selects `amh` or `auto` explicitly.
- Browser `MediaRecorder` audio formats vary across browsers (Chrome/Firefox typically emit `.webm` or `.ogg`, Safari emits `.mp4`/`.m4a`). Devices without microphone support can use the **Upload audio** control or type manually.
- Very long scenarios or non-JSON provider replies automatically trigger the safe fallback path.
- AI outputs and directory listings are informational only and require human review; real-world deployment still requires the safeguarding and resource-verification gates in [VALIDATION.md](VALIDATION.md).
