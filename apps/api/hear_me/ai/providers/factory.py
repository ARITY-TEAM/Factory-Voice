"""Factory for resolving the active AI provider."""

from typing import Optional

from django.conf import settings

from ..exceptions import AIConfigurationError
from .base import AIProvider
from .gemini import GeminiAIProvider
from .hasab import HasabAIProvider
from .mock import MockAIProvider


def get_ai_provider(provider_name: Optional[str] = None) -> AIProvider:
    """Instantiate the configured AI provider."""
    selected = (
        provider_name
        if provider_name is not None
        else getattr(settings, "AI_PROVIDER", "mock")
    ).strip().lower()

    if selected == "hasab":
        provider = HasabAIProvider()
        if not provider.is_configured():
            raise AIConfigurationError(
                "AI_PROVIDER is set to 'hasab' but HASAB_API_KEY is missing."
            )
        return provider

    if selected == "gemini":
        provider = GeminiAIProvider()
        if not provider.is_configured():
            raise AIConfigurationError(
                "AI_PROVIDER is set to 'gemini' but GEMINI_API_KEY is missing."
            )
        return provider

    if selected in ("mock", ""):
        return MockAIProvider()

    raise AIConfigurationError(f"Unsupported AI_PROVIDER configured: {selected}")
