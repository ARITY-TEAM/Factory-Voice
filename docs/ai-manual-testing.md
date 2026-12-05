# Manual Integration Testing Guide (Live Gemini or Hasab)

Use this guide to verify end-to-end integration with a real provider API key in a local development environment.

> **Safety reminder:** Test only with **synthetic scenarios**. Never enter real survivor names, phone numbers, employer names, or identifying personal details.

---

## 1. Prerequisites

1. Obtain a Gemini API key from Google AI Studio, or a Hasab API key from https://developer.hasab.ai/.
2. In `TISMA/.env` (never commit this file), configure Gemini:
   ```ini
   AI_PROVIDER=gemini
   GEMINI_API_KEY=your-gemini-api-key
   GEMINI_MODEL=gemini-3.6-flash
   GEMINI_TIMEOUT_SECONDS=45
   GEMINI_MAX_RETRIES=2
   ```
   Or use Hasab by setting `AI_PROVIDER=hasab` and `HASAB_API_KEY=your-hasab-api-key`.
3. Start the backend and frontend:
   ```powershell
   pnpm start
   ```

---

## 2. Verify Readiness Endpoint

Open or curl `http://localhost:8000/api/ai/status`:
- Confirm `"provider"` matches your selected provider and `"configured": true`.
- Confirm the response does **not** include your API key.

---

## 3. Manual End-to-End Test Cases

### Test 1 — Voice Recording & Transcription (English)
1. Open `http://localhost:5173/#support`.
2. Check the AI consent checkbox.
3. Set **Spoken language** to `English (eng)` and click **Record voice**.
4. Allow browser microphone access and speak a synthetic test phrase (e.g., *"My supervisor withheld my wages and I want to know my legal rights"*).
5. Click **Stop**.
6. **Expected:** Recording state transitions to *Transcribing...*, then displays an editable transcription preview and populates the textarea. Edit a word to verify user correction works.

### Test 2 — Voice Recording & Transcription (Amharic)
1. Set **Spoken language** to `Amharic (amh)` and click **Record voice**.
2. Speak a short Amharic test phrase (or upload a short `.mp3`/`.wav`/`.m4a` Amharic recording via **Upload audio**).
3. **Expected:** Amharic transcription appears in Ge'ez script for review and editing.

### Test 3 — Mixed Amharic-English Situation Understanding & Categories
1. Enter a mixed-language synthetic input, e.g. `My supervisor በጣም ያስፈራራኛል and withheld my salary.`
2. Click **Analyze & suggest categories**.
3. **Expected:**
   - `Detected: Mixed Amharic & English` badge appears.
   - **View translation** reveals an English translation while preserving original text.
   - Situation summary, safety note, and suggested categories (such as `Immediate safety` and `Worker rights / exploitation support`) appear with reasons.
   - Clicking **Accept** selects the category and filters the Support Options directory; clicking **Dismiss** hides a suggestion.

### Test 4 — English ↔ Amharic Translation & Language-Aware Response
1. Set **Response language** to `Amharic (amh)` and enter an English synthetic test input.
2. Click **Translate to Amharic** and verify the translated preview appears while your original text remains unchanged.
3. Click **Analyze & suggest categories** and verify the guidance response is returned in Amharic.

### Test 5 — Urgent Safety Handling
1. Enter: `Someone threatened to hurt me tonight and I have nowhere safe to sleep.`
2. **Expected:** Red **Immediate safety note** banner appears stating Factory Reset is not an emergency service and prioritizing safety without claiming any shelter or person is automatically safe.

### Test 6 — Report Form Integration
1. Open `http://localhost:5173/#report`.
2. Click **Optional: Use voice input or AI category assist**, check consent, record or type a synthetic workplace issue, and click **Suggest report category**.
3. Accept a suggestion and verify it populates the **What happened?** dropdown without auto-submitting the form.

### Test 7 — Fallback Verification
1. Temporarily set an invalid provider key in `.env` and restart the API.
2. Run **Analyze & suggest categories** in `#support`.
3. **Expected:** Friendly error message + **Retry AI analysis** button appears, your entered text is preserved, and manual category selection + `#report` submission continue to work normally.
4. Restore your valid key (or set `AI_PROVIDER=mock`) when finished.
