"""End-to-end orchestrator coordinating all 6 AI processing responsibilities."""

import logging
from typing import Optional

from ..exceptions import AIModuleError
from ..providers import AIProvider, get_ai_provider
from .categories import CategoryRecommendationService
from .language import LanguageService, detect_language, normalize_language_code
from .safety import SafetyAssessmentService
from .understanding import SituationUnderstandingService

logger = logging.getLogger(__name__)


class ScenarioAnalysisOrchestrator:
    """Coordinates language detection, translation, understanding, categories, safety, and response generation."""

    def __init__(self, provider: Optional[AIProvider] = None):
        self._provider = provider
        self.category_service = CategoryRecommendationService()
        self.safety_service = SafetyAssessmentService()

    def _get_provider(self) -> AIProvider:
        return self._provider or get_ai_provider()

    def analyze_scenario(
        self,
        *,
        text: str,
        preferred_language: Optional[str] = None,
        domain: str = "support",
        include_translation: bool = True,
    ) -> dict:
        original_text = (text or "").strip()
        detected_language = detect_language(original_text)
        response_language = self._resolve_response_language(
            preferred_language=preferred_language,
            detected_language=detected_language,
        )

        if not original_text:
            return self._build_empty_input_response(
                response_language=response_language
            )

        provider = self._get_provider()
        language_service = LanguageService(provider=provider)
        understanding_service = SituationUnderstandingService(provider=provider)

        translated_text = ""
        translation_target = "eng" if detected_language in ("amh", "mixed") else "amh"
        if include_translation and provider.provider_name != "mock":
            translated_text, _ = language_service.safe_translate(
                text=original_text,
                target_language=translation_target,
                source_language=detected_language if detected_language in ("eng", "amh") else None,
            )
        elif include_translation and detected_language in ("amh", "mixed"):
            translated_text, _ = language_service.safe_translate(
                text=original_text,
                target_language="eng",
                source_language="amh" if detected_language == "amh" else None,
            )

        analysis_input = original_text
        if detected_language in ("amh", "mixed") and translated_text and translated_text != original_text:
            # Give the conversational model both original and English translation for mixed-language robustness
            analysis_input = (
                f"Original ({detected_language}): {original_text}\n"
                f"English translation reference: {translated_text}"
            )

        understood = understanding_service.analyze(
            user_text=analysis_input,
            response_language=response_language,
            domain=domain,
        )
        raw = understood["raw"]

        suggested_categories = self.category_service.validate_suggestions(
            raw.get("suggestedCategories"), domain=domain
        )
        suggested_ids = [item["categoryId"] for item in suggested_categories]

        raw_needs = raw.get("identifiedNeeds")
        identified_needs = (
            [str(n).strip() for n in raw_needs if str(n).strip()]
            if isinstance(raw_needs, list)
            else []
        )
        if not identified_needs and suggested_categories:
            identified_needs = [item["categoryName"] for item in suggested_categories]

        safety = self.safety_service.assess(
            text=f"{original_text} {translated_text}".strip(),
            ai_risk_level=raw.get("riskLevel", "low"),
            ai_safety_guidance=raw.get("safetyGuidance", ""),
            suggested_category_ids=suggested_ids,
            response_language=response_language,
        )

        situation_summary = self.safety_service.sanitize_text(
            raw.get("situationSummary", "")
        )
        if not situation_summary:
            situation_summary = self._fallback_summary(
                suggested_categories, response_language
            )

        requires_clarification = bool(raw.get("requiresClarification", False))
        clarification_question = self.safety_service.sanitize_text(
            raw.get("clarificationQuestion", "")
        )

        response_text = self.safety_service.sanitize_text(raw.get("response", ""))
        if not response_text:
            response_text = self._default_empathetic_response(
                suggested_categories=suggested_categories,
                requires_clarification=requires_clarification,
                clarification_question=clarification_question,
                response_language=response_language,
            )

        # Ensure response respects preferred language if model drifted on Amharic
        if response_language == "amh" and detect_language(response_text) == "eng":
            translated_resp, ok = language_service.safe_translate(
                text=response_text,
                target_language="amh",
                source_language="eng",
            )
            if ok and translated_resp:
                response_text = translated_resp

        suggested_next_steps = self._build_next_steps(
            suggested_ids, safety["riskLevel"]
        )

        return {
            # Rich AI contract
            "originalText": original_text,
            "detectedLanguage": detected_language,
            "translatedText": translated_text or original_text,
            "responseLanguage": response_language,
            "situationSummary": situation_summary,
            "identifiedNeeds": identified_needs,
            "suggestedCategories": suggested_categories,
            "riskLevel": safety["riskLevel"],
            "safetyGuidance": safety["safetyGuidance"],
            "response": response_text,
            "requiresClarification": requires_clarification,
            "clarificationQuestion": clarification_question,
            "provider": understood["provider"],
            "providerAvailable": True,
            "fallbackUsed": False,
            # Backwards-compatible HEAR ME contract fields
            "support_needs": suggested_ids,
            "urgency_indicators": safety["urgencyIndicators"],
            "barriers": [],
            "suggested_next_steps": suggested_next_steps,
            "requires_user_confirmation": True,
            "manual_fallback_available": True,
        }

    def build_unavailable_fallback(
        self,
        *,
        text: str,
        preferred_language: Optional[str] = None,
        error: Optional[AIModuleError] = None,
    ) -> dict:
        """Build an honest, non-fabricated fallback payload when the external AI provider fails."""
        original_text = (text or "").strip()
        detected_language = detect_language(original_text) if original_text else "eng"
        response_language = self._resolve_response_language(
            preferred_language=preferred_language,
            detected_language=detected_language,
        )
        error_message = (
            error.safe_message
            if error is not None
            else "AI analysis is currently unavailable. Your input was preserved and you can choose categories manually."
        )
        if response_language == "amh":
            fallback_msg = (
                "የAI ትንተና በአሁኑ ጊዜ አይገኝም። ያስገቡት ጽሁፍ ተጠብቋል፤ እባክዎ ድጋፍ ምድቦችን በእጅ ይምረጡ ወይም እንደገና ይሞክሩ።"
            )
        else:
            fallback_msg = error_message

        return {
            "originalText": original_text,
            "detectedLanguage": detected_language,
            "translatedText": original_text,
            "responseLanguage": response_language,
            "situationSummary": "",
            "identifiedNeeds": [],
            "suggestedCategories": [],
            "riskLevel": "low",
            "safetyGuidance": (
                "Manual support selection remains available without AI. If anyone is in immediate danger, prioritize physical safety first."
            ),
            "response": fallback_msg,
            "requiresClarification": False,
            "clarificationQuestion": "",
            "provider": "unavailable",
            "providerAvailable": False,
            "fallbackUsed": True,
            "errorCode": error.code if error else "ai_unavailable",
            "errorMessage": error_message,
            "retryable": error.retryable if error else True,
            "support_needs": [],
            "urgency_indicators": [],
            "barriers": [],
            "suggested_next_steps": ["Choose a support category manually"],
            "requires_user_confirmation": True,
            "manual_fallback_available": True,
        }

    @staticmethod
    def _resolve_response_language(
        *, preferred_language: Optional[str], detected_language: str
    ) -> str:
        if preferred_language and preferred_language not in ("auto", "mixed"):
            norm = normalize_language_code(preferred_language, default="eng")
            if norm in ("eng", "amh"):
                return norm
        if detected_language == "amh":
            return "amh"
        return "eng"

    @staticmethod
    def _build_empty_input_response(*, response_language: str) -> dict:
        question = (
            "እባክዎ ሁኔታዎን ወይም የሚፈልጉትን ድጋፍ በጥቂቱ ያካፍሉ፣ ወይም ከምድቦቹ በእጅ ይምረጡ።"
            if response_language == "amh"
            else "Please share a brief description of your situation or select a support category manually."
        )
        return {
            "originalText": "",
            "detectedLanguage": response_language,
            "translatedText": "",
            "responseLanguage": response_language,
            "situationSummary": "",
            "identifiedNeeds": [],
            "suggestedCategories": [],
            "riskLevel": "low",
            "safetyGuidance": (
                "No input is required to browse categories manually."
            ),
            "response": question,
            "requiresClarification": True,
            "clarificationQuestion": question,
            "provider": "none",
            "providerAvailable": True,
            "fallbackUsed": False,
            "support_needs": [],
            "urgency_indicators": [],
            "barriers": [],
            "suggested_next_steps": ["Choose a support category manually"],
            "requires_user_confirmation": True,
            "manual_fallback_available": True,
        }

    @staticmethod
    def _fallback_summary(suggested_categories: list[dict], response_language: str) -> str:
        if not suggested_categories:
            return (
                "No specific support category matched automatically."
                if response_language == "eng"
                else "በራስ-ሰር የተለየ የድጋፍ ምድብ አልተገኘም።"
            )
        names = ", ".join(item["categoryName"] for item in suggested_categories[:3])
        return (
            f"Based on what you shared, these areas may be relevant: {names}."
            if response_language == "eng"
            else f"ባጋሩት መረጃ መሠረት እነዚህ ዘርፎች ተዛማጅ ሊሆኑ ይችላሉ፦ {names}።"
        )

    @staticmethod
    def _default_empathetic_response(
        *,
        suggested_categories: list[dict],
        requires_clarification: bool,
        clarification_question: str,
        response_language: str,
    ) -> str:
        if requires_clarification and clarification_question:
            return clarification_question
        if not suggested_categories:
            return (
                "Thank you for sharing. We could not match a specific category automatically—please add a little more context or select categories manually."
                if response_language == "eng"
                else "ስላጋሩ እናመሰግናለን። በራስ-ሰር ምድብ መምረጥ አልቻልንም፤ እባክዎ ተጨማሪ ዝርዝር ያክሉ ወይም በእጅ ይምረጡ።"
            )
        names = ", ".join(item["categoryName"] for item in suggested_categories[:3])
        return (
            f"Thank you for reaching out. Support areas that may help include: {names}. Please review and choose only what fits your situation."
            if response_language == "eng"
            else f"ስላጋሩ እናመሰግናለን። ሊረዱ የሚችሉ የድጋፍ ዘርፎች፦ {names}። እባክዎ ከሁኔታዎ ጋር የሚስማማውን ብቻ ይምረጡ።"
        )

    @staticmethod
    def _build_next_steps(category_ids: list[str], risk_level: str) -> list[str]:
        steps: list[str] = []
        if "immediate_safety" in category_ids or risk_level == "urgent":
            steps.append("Review immediate safety options")
        if "medical_care" in category_ids:
            steps.append("Explore medical care resources")
        if "legal_assistance" in category_ids:
            steps.append("Explore legal information resources")
        if "safe_accommodation" in category_ids or "food_basic_needs" in category_ids:
            steps.append("Explore accommodation and basic-needs resources")
        if "psychosocial_support" in category_ids:
            steps.append("Explore psychosocial support resources")
        if not steps:
            steps.append("Review suggested categories or choose manually")
        return steps
