"""High-level analysis facade delegating to the modular AI orchestrator."""

from typing import Optional

from .services import ScenarioAnalysisOrchestrator


def analyze(
    description: str,
    language: str = "en",
    *,
    preferred_response_language: Optional[str] = None,
    domain: str = "support",
    include_translation: bool = True,
) -> dict:
    """Analyze a user-described situation using the configured AI provider."""
    orchestrator = ScenarioAnalysisOrchestrator()
    return orchestrator.analyze_scenario(
        text=description,
        preferred_language=preferred_response_language or language,
        domain=domain,
        include_translation=include_translation,
    )
