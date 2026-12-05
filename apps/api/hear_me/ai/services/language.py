"""Language detection, code normalization, and translation orchestration."""

import re
from typing import Optional

from ..exceptions import AIInputValidationError, AIModuleError
from ..providers import AIProvider, get_ai_provider

ETHIOPIC_CHAR_RE = re.compile(r"[\u1200-\u137F]")
LATIN_CHAR_RE = re.compile(r"[A-Za-z]")

LANGUAGE_ALIASES = {
    "en": "eng",
    "eng": "eng",
    "english": "eng",
    "am": "amh",
    "amh": "amh",
    "amharic": "amh",
    "om": "orm",
    "orm": "orm",
    "oromo": "orm",
    "afaan oromoo": "orm",
    "ti": "tir",
    "tir": "tir",
    "tigrinya": "tir",
    "auto": "auto",
    "mixed": "mixed",
}


def normalize_language_code(code: Optional[str], *, default: str = "eng") -> str:
    """Normalize project ('en'/'am') and Hasab ('eng'/'amh') language codes."""
    if not code:
        return default
    cleaned = str(code).strip().lower()
    return LANGUAGE_ALIASES.get(cleaned, default)


def detect_language(text: str) -> str:
    """Detect whether input text is English ('eng'), Amharic ('amh'), or 'mixed'."""
    ethiopic_count = len(ETHIOPIC_CHAR_RE.findall(text or ""))
    latin_count = len(LATIN_CHAR_RE.findall(text or ""))
    total = ethiopic_count + latin_count

    if total == 0:
        return "eng"
    if ethiopic_count > 0 and latin_count > 0:
        ethiopic_ratio = ethiopic_count / total
        if 0.15 <= ethiopic_ratio <= 0.85:
            return "mixed"
        return "amh" if ethiopic_ratio > 0.85 else "eng"
    if ethiopic_count > 0:
        return "amh"
    return "eng"


class LanguageService:
    """Handles language detection and provider-based translation with fallback safety."""

    def __init__(self, provider: Optional[AIProvider] = None):
        self._provider = provider

    def _get_provider(self) -> AIProvider:
        return self._provider or get_ai_provider()

    def translate_text(
        self,
        *,
        text: str,
        target_language: str,
        source_language: Optional[str] = None,
    ) -> dict:
        cleaned = (text or "").strip()
        if not cleaned:
            raise AIInputValidationError("Text to translate cannot be empty.")

        normalized_target = normalize_language_code(target_language, default="eng")
        if normalized_target not in ("eng", "amh"):
            raise AIInputValidationError(
                "Target language must be 'amh' (Amharic) or 'eng' (English)."
            )

        detected = detect_language(cleaned)
        normalized_source: Optional[str] = None
        if source_language and source_language not in ("auto", "mixed"):
            candidate = normalize_language_code(source_language, default="")
            if candidate in ("eng", "amh"):
                normalized_source = candidate
        elif detected in ("eng", "amh"):
            normalized_source = detected

        if normalized_source == normalized_target:
            return {
                "originalText": cleaned,
                "sourceLanguage": detected,
                "targetLanguage": normalized_target,
                "translatedText": cleaned,
                "provider": "passthrough",
                "translationSkipped": True,
            }

        provider = self._get_provider()
        result = provider.translate(
            text=cleaned,
            target_language=normalized_target,
            source_language=normalized_source,
        )
        return {
            "originalText": cleaned,
            "sourceLanguage": result.source_language or detected,
            "targetLanguage": normalize_language_code(
                result.target_language, default=normalized_target
            ),
            "translatedText": result.translated_text,
            "provider": result.provider,
            "translationSkipped": False,
        }

    def safe_translate(
        self,
        *,
        text: str,
        target_language: str,
        source_language: Optional[str] = None,
    ) -> tuple[str, bool]:
        """Attempt translation; return (translated_or_original, succeeded) without crashing."""
        try:
            res = self.translate_text(
                text=text,
                target_language=target_language,
                source_language=source_language,
            )
            return res["translatedText"], True
        except AIModuleError:
            return text, False
