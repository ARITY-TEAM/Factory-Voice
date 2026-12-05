"""Situation understanding service using Hasab conversational AI."""

import json
import re
from typing import Optional

from ..exceptions import AIInvalidResponseError
from ..providers import AIProvider, get_ai_provider
from .categories import CategoryRecommendationService

JSON_FENCE_RE = re.compile(r"```(?:json)?\s*(\{.*?\})\s*```", re.DOTALL)


def _extract_json_object(raw_content: str) -> dict:
    """Parse JSON from model output, tolerating fenced markdown blocks."""
    text = (raw_content or "").strip()
    if not text:
        raise AIInvalidResponseError("Empty response received from AI model.")

    fenced = JSON_FENCE_RE.search(text)
    if fenced:
        text = fenced.group(1).strip()
    elif not text.startswith("{"):
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end > start:
            text = text[start : end + 1]

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError as exc:
        raise AIInvalidResponseError(
            "AI response was not valid JSON."
        ) from exc

    if not isinstance(parsed, dict):
        raise AIInvalidResponseError("AI JSON payload must be an object.")
    return parsed


class SituationUnderstandingService:
    """Builds safety-constrained prompts and parses structured situation analysis."""

    def __init__(self, provider: Optional[AIProvider] = None):
        self._provider = provider

    def _get_provider(self) -> AIProvider:
        return self._provider or get_ai_provider()

    def build_prompt(
        self,
        *,
        user_text: str,
        response_language: str,
        domain: str = "support",
    ) -> str:
        catalog = CategoryRecommendationService.get_catalog(domain)
        categories_lines = "\n".join(
            f'- "{cat_id}": {label}' for cat_id, label in catalog.items()
        )
        target_lang_label = (
            "Amharic (amh)" if response_language == "amh" else "English (eng)"
        )

        return (
            "You are a respectful, empathetic, nonjudgmental support-navigation assistant for Factory Reset (HEAR ME).\n"
            "Analyze the user's situation below. The input may be in English, Amharic, or mixed Amharic-English.\n"
            "Rules:\n"
            "1. Do NOT blame or shame the user. Use simple, accessible language.\n"
            "2. Do NOT claim to be a lawyer, doctor, counselor, or emergency service.\n"
            "3. Do NOT assume family, partner, police, employer, or shelter is safe.\n"
            "4. Do NOT guarantee that any support service is available.\n"
            "5. Do NOT invent category IDs. Choose ONLY from Allowed Categories below.\n"
            "6. Put the primary recommendation first in suggestedCategories, followed by relevant alternatives.\n"
            "7. Only include confidence (0.0 to 1.0) when meaningfully justified; otherwise omit or use null.\n"
            "8. If essential details are missing or the text is unrelated/too vague, set requiresClarification=true and ask one gentle clarifying question.\n"
            "9. Recognize urgent danger (threats tonight, physical danger, no safe place, minor at risk) and set riskLevel to 'urgent' or 'high'.\n"
            f"10. Write 'response', 'safetyGuidance', and 'clarificationQuestion' in {target_lang_label}.\n"
            "11. Return ONLY a single valid JSON object with keys:\n"
            "   situationSummary (string), identifiedNeeds (array of strings), "
            "suggestedCategories (array of {categoryId, categoryName, reason, confidence}), "
            "riskLevel ('low'|'medium'|'high'|'urgent'), safetyGuidance (string), "
            "response (string), requiresClarification (boolean), clarificationQuestion (string).\n\n"
            f"CATEGORY_DOMAIN: {domain}\n"
            f"RESPONSE_LANGUAGE: {response_language}\n"
            f"Allowed Categories:\n{categories_lines}\n\n"
            f"USER_SCENARIO:\n{user_text}"
        )

    def analyze(
        self,
        *,
        user_text: str,
        response_language: str,
        domain: str = "support",
    ) -> dict:
        provider = self._get_provider()
        prompt = self.build_prompt(
            user_text=user_text,
            response_language=response_language,
            domain=domain,
        )
        chat_result = provider.chat(message=prompt, temperature=0.2, max_tokens=900)
        parsed = _extract_json_object(chat_result.content)
        return {
            "raw": parsed,
            "provider": chat_result.provider,
            "model": chat_result.model,
        }
